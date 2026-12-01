-- =====================================================================
-- Phase 2: dark stores, store operations (picking, FEFO batches, purchasing)
-- and delivery partners (assignment, tracking, earnings, payouts, SOS)
-- =====================================================================

INSERT INTO roles (name) VALUES ('ROLE_STORE_MANAGER'), ('ROLE_DELIVERY_PARTNER')
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------- dark stores
CREATE TABLE stores (
    id                 BIGSERIAL PRIMARY KEY,
    code               VARCHAR(20)   NOT NULL UNIQUE,
    name               VARCHAR(120)  NOT NULL,
    address            VARCHAR(300)  NOT NULL,
    city               VARCHAR(80)   NOT NULL,
    pincode            VARCHAR(6)    NOT NULL,
    phone              VARCHAR(15),
    latitude           NUMERIC(9,6),
    longitude          NUMERIC(9,6),
    opens_at           TIME          NOT NULL DEFAULT '07:00',
    closes_at          TIME          NOT NULL DEFAULT '22:00',
    accepting_orders   BOOLEAN       NOT NULL DEFAULT TRUE,
    active             BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO stores (code, name, address, city, pincode, phone, latitude, longitude)
VALUES ('CHN-01', 'Namma Thottam Chennai Hub', 'Chennai', 'Chennai', '600017', NULL, 13.041700, 80.233900);

ALTER TABLE delivery_zones ADD COLUMN store_id BIGINT REFERENCES stores(id) ON DELETE SET NULL;
UPDATE delivery_zones SET store_id = (SELECT id FROM stores WHERE code = 'CHN-01');

-- Store managers belong to one store
ALTER TABLE users ADD COLUMN store_id BIGINT REFERENCES stores(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------- orders: fulfilment fields
ALTER TABLE orders ADD COLUMN store_id     BIGINT REFERENCES stores(id);
ALTER TABLE orders ADD COLUMN delivery_otp VARCHAR(6);
ALTER TABLE orders ADD COLUMN pickup_code  VARCHAR(6);
ALTER TABLE orders ADD COLUMN packed_at    TIMESTAMP;
ALTER TABLE orders ADD COLUMN delivered_at TIMESTAMP;
UPDATE orders SET store_id = (SELECT id FROM stores WHERE code = 'CHN-01');
-- Existing orders get codes so they can still be delivered through the partner app
UPDATE orders SET delivery_otp = LPAD((FLOOR(RANDOM() * 10000))::INT::TEXT, 4, '0'),
                  pickup_code  = LPAD((FLOOR(RANDOM() * 10000))::INT::TEXT, 4, '0');
CREATE INDEX idx_orders_store_status ON orders(store_id, status);

ALTER TABLE order_items ADD COLUMN picked_quantity INT NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------- products: barcodes
ALTER TABLE products ADD COLUMN barcode VARCHAR(32);
UPDATE products SET barcode = '890' || LPAD(id::TEXT, 10, '0');
CREATE UNIQUE INDEX uk_products_barcode ON products(barcode) WHERE barcode IS NOT NULL;

-- ---------------------------------------------------------------- suppliers & purchase orders
CREATE TABLE suppliers (
    id            BIGSERIAL PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    contact_name  VARCHAR(120),
    phone         VARCHAR(15),
    email         VARCHAR(160),
    gstin         VARCHAR(15),
    address       VARCHAR(300),
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE purchase_orders (
    id             BIGSERIAL PRIMARY KEY,
    po_number      VARCHAR(30)   NOT NULL UNIQUE,
    store_id       BIGINT        NOT NULL REFERENCES stores(id),
    supplier_id    BIGINT        NOT NULL REFERENCES suppliers(id),
    status         VARCHAR(20)   NOT NULL,
    expected_date  DATE,
    notes          VARCHAR(500),
    total_cost     NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_by     BIGINT        REFERENCES users(id) ON DELETE SET NULL,
    ordered_at     TIMESTAMP,
    received_at    TIMESTAMP,
    created_at     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_po_store ON purchase_orders(store_id, created_at DESC);

CREATE TABLE purchase_order_items (
    id                 BIGSERIAL PRIMARY KEY,
    purchase_order_id  BIGINT        NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id         BIGINT        NOT NULL REFERENCES products(id),
    quantity           INT           NOT NULL CHECK (quantity > 0),
    unit_cost          NUMERIC(10,2) NOT NULL CHECK (unit_cost >= 0),
    received_quantity  INT           NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------- FEFO stock batches
CREATE TABLE inventory_batches (
    id                  BIGSERIAL PRIMARY KEY,
    product_id          BIGINT        NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    batch_code          VARCHAR(40)   NOT NULL,
    quantity_received   INT           NOT NULL CHECK (quantity_received > 0),
    quantity_remaining  INT           NOT NULL CHECK (quantity_remaining >= 0),
    expiry_date         DATE,
    unit_cost           NUMERIC(10,2),
    purchase_order_id   BIGINT        REFERENCES purchase_orders(id) ON DELETE SET NULL,
    received_at         TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_batches_fefo ON inventory_batches(product_id, expiry_date, received_at) WHERE quantity_remaining > 0;

-- Which batches each packed order line was taken from (so a cancellation can put them back)
CREATE TABLE order_item_batches (
    id             BIGSERIAL PRIMARY KEY,
    order_item_id  BIGINT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
    batch_id       BIGINT NOT NULL REFERENCES inventory_batches(id) ON DELETE CASCADE,
    quantity       INT    NOT NULL CHECK (quantity > 0)
);
CREATE INDEX idx_oib_item ON order_item_batches(order_item_id);

CREATE TABLE stock_movements (
    id          BIGSERIAL PRIMARY KEY,
    product_id  BIGINT       NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    batch_id    BIGINT       REFERENCES inventory_batches(id) ON DELETE SET NULL,
    type        VARCHAR(20)  NOT NULL,
    quantity    INT          NOT NULL,
    reason      VARCHAR(255),
    reference   VARCHAR(40),
    user_id     BIGINT       REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_stock_movements_created ON stock_movements(created_at DESC);
CREATE INDEX idx_stock_movements_product ON stock_movements(product_id, created_at DESC);

-- ---------------------------------------------------------------- delivery partners
CREATE TABLE delivery_partners (
    id                   BIGSERIAL PRIMARY KEY,
    user_id              BIGINT        NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    store_id             BIGINT        REFERENCES stores(id) ON DELETE SET NULL,
    vehicle_type         VARCHAR(20)   NOT NULL,
    vehicle_number       VARCHAR(20),
    licence_number       VARCHAR(30),
    kyc_status           VARCHAR(20)   NOT NULL DEFAULT 'PENDING',
    kyc_note             VARCHAR(255),
    bank_account_name    VARCHAR(120),
    bank_account_number  VARCHAR(20),
    bank_ifsc            VARCHAR(11),
    bank_verified        BOOLEAN       NOT NULL DEFAULT FALSE,
    online               BOOLEAN       NOT NULL DEFAULT FALSE,
    last_latitude        NUMERIC(9,6),
    last_longitude       NUMERIC(9,6),
    last_location_at     TIMESTAMP,
    created_at           TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_partners_store_online ON delivery_partners(store_id, online);

CREATE TABLE delivery_assignments (
    id               BIGSERIAL PRIMARY KEY,
    order_id         BIGINT        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    partner_id       BIGINT        NOT NULL REFERENCES delivery_partners(id) ON DELETE CASCADE,
    status           VARCHAR(20)   NOT NULL,
    offered_at       TIMESTAMP     NOT NULL,
    responded_at     TIMESTAMP,
    picked_up_at     TIMESTAMP,
    delivered_at     TIMESTAMP,
    reject_reason    VARCHAR(255),
    earning          NUMERIC(10,2) NOT NULL DEFAULT 0,
    cash_collected   NUMERIC(10,2) NOT NULL DEFAULT 0,
    cash_settled     BOOLEAN       NOT NULL DEFAULT FALSE,
    received_by      VARCHAR(60),
    delivery_note    VARCHAR(255),
    delivery_latitude   NUMERIC(9,6),
    delivery_longitude  NUMERIC(9,6),
    rating           INT           CHECK (rating BETWEEN 1 AND 5),
    rating_comment   VARCHAR(500)
);
CREATE INDEX idx_assignments_order ON delivery_assignments(order_id);
CREATE INDEX idx_assignments_partner ON delivery_assignments(partner_id, status);
-- An order can only have one live (offered / accepted / picked up) assignment at a time
CREATE UNIQUE INDEX uk_assignments_live ON delivery_assignments(order_id)
    WHERE status IN ('OFFERED', 'ACCEPTED', 'PICKED_UP');

CREATE TABLE partner_payouts (
    id            BIGSERIAL PRIMARY KEY,
    partner_id    BIGINT        NOT NULL REFERENCES delivery_partners(id) ON DELETE CASCADE,
    amount        NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    status        VARCHAR(20)   NOT NULL,
    reference     VARCHAR(60),
    note          VARCHAR(255),
    requested_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at  TIMESTAMP
);
CREATE INDEX idx_payouts_partner ON partner_payouts(partner_id, requested_at DESC);

CREATE TABLE sos_alerts (
    id           BIGSERIAL PRIMARY KEY,
    partner_id   BIGINT       NOT NULL REFERENCES delivery_partners(id) ON DELETE CASCADE,
    order_id     BIGINT       REFERENCES orders(id) ON DELETE SET NULL,
    latitude     NUMERIC(9,6),
    longitude    NUMERIC(9,6),
    message      VARCHAR(255),
    resolved     BOOLEAN      NOT NULL DEFAULT FALSE,
    resolved_by  BIGINT       REFERENCES users(id) ON DELETE SET NULL,
    resolved_at  TIMESTAMP,
    created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_sos_open ON sos_alerts(resolved, created_at DESC);
