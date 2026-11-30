-- =====================================================================
-- Namma Thottam - PostgreSQL schema
-- =====================================================================

CREATE TABLE roles (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE users (
    id          BIGSERIAL PRIMARY KEY,
    full_name   VARCHAR(120) NOT NULL,
    email       VARCHAR(160) NOT NULL UNIQUE,
    phone       VARCHAR(15),
    password    VARCHAR(100) NOT NULL,
    enabled     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_phone ON users(phone);

CREATE TABLE user_roles (
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id     BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE password_reset_tokens (
    id          BIGSERIAL PRIMARY KEY,
    token       VARCHAR(100) NOT NULL UNIQUE,
    user_id     BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at  TIMESTAMP    NOT NULL,
    used        BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE addresses (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label         VARCHAR(30)  NOT NULL DEFAULT 'Home',
    full_name     VARCHAR(120) NOT NULL,
    phone         VARCHAR(15)  NOT NULL,
    line1         VARCHAR(200) NOT NULL,
    line2         VARCHAR(200),
    landmark      VARCHAR(120),
    city          VARCHAR(80)  NOT NULL,
    district      VARCHAR(80)  NOT NULL,
    state         VARCHAR(60)  NOT NULL DEFAULT 'Tamil Nadu',
    pincode       VARCHAR(6)   NOT NULL,
    is_default    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_addresses_user ON addresses(user_id);

CREATE TABLE categories (
    id             BIGSERIAL PRIMARY KEY,
    name           VARCHAR(80)  NOT NULL UNIQUE,
    slug           VARCHAR(100) NOT NULL UNIQUE,
    description    VARCHAR(500),
    image_url      VARCHAR(500),
    icon           VARCHAR(16),
    display_order  INT          NOT NULL DEFAULT 0,
    active         BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE products (
    id               BIGSERIAL PRIMARY KEY,
    name             VARCHAR(150)  NOT NULL,
    slug             VARCHAR(180)  NOT NULL UNIQUE,
    description      TEXT,
    category_id      BIGINT        NOT NULL REFERENCES categories(id),
    price            NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    discount_price   NUMERIC(10,2) CHECK (discount_price >= 0),
    unit_quantity    NUMERIC(10,2) NOT NULL DEFAULT 1,
    unit             VARCHAR(20)   NOT NULL,
    best_seller      BOOLEAN       NOT NULL DEFAULT FALSE,
    todays_special   BOOLEAN       NOT NULL DEFAULT FALSE,
    recommended      BOOLEAN       NOT NULL DEFAULT FALSE,
    active           BOOLEAN       NOT NULL DEFAULT TRUE,
    sold_count       INT           NOT NULL DEFAULT 0,
    created_at       TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_name ON products(LOWER(name));
CREATE INDEX idx_products_created ON products(created_at DESC);

CREATE TABLE product_images (
    id           BIGSERIAL PRIMARY KEY,
    product_id   BIGINT       NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    url          VARCHAR(500) NOT NULL,
    sort_order   INT          NOT NULL DEFAULT 0
);
CREATE INDEX idx_product_images_product ON product_images(product_id);

CREATE TABLE inventory (
    id                   BIGSERIAL PRIMARY KEY,
    product_id           BIGINT    NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
    quantity             INT       NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    low_stock_threshold  INT       NOT NULL DEFAULT 10,
    updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE coupons (
    id                BIGSERIAL PRIMARY KEY,
    code              VARCHAR(30)   NOT NULL UNIQUE,
    description       VARCHAR(255),
    discount_type     VARCHAR(10)   NOT NULL,
    discount_value    NUMERIC(10,2) NOT NULL CHECK (discount_value > 0),
    min_order_amount  NUMERIC(10,2) NOT NULL DEFAULT 0,
    max_discount      NUMERIC(10,2),
    valid_from        TIMESTAMP,
    valid_to          TIMESTAMP,
    usage_limit       INT,
    used_count        INT           NOT NULL DEFAULT 0,
    active            BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE carts (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT    NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    coupon_code  VARCHAR(30),
    updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cart_items (
    id          BIGSERIAL PRIMARY KEY,
    cart_id     BIGINT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    product_id  BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity    INT    NOT NULL CHECK (quantity > 0),
    CONSTRAINT uk_cart_product UNIQUE (cart_id, product_id)
);

CREATE TABLE delivery_zones (
    id                   BIGSERIAL PRIMARY KEY,
    pincode              VARCHAR(6)    NOT NULL UNIQUE,
    area_name            VARCHAR(120)  NOT NULL,
    district             VARCHAR(80)   NOT NULL,
    serviceable          BOOLEAN       NOT NULL DEFAULT TRUE,
    same_day_available   BOOLEAN       NOT NULL DEFAULT TRUE,
    same_day_cutoff      TIME          NOT NULL DEFAULT '16:00',
    delivery_charge      NUMERIC(10,2) NOT NULL DEFAULT 30,
    free_delivery_above  NUMERIC(10,2) NOT NULL DEFAULT 499,
    min_order_amount     NUMERIC(10,2) NOT NULL DEFAULT 0
);

CREATE TABLE delivery_slots (
    id          BIGSERIAL PRIMARY KEY,
    label       VARCHAR(60) NOT NULL,
    start_time  TIME        NOT NULL,
    end_time    TIME        NOT NULL,
    max_orders  INT         NOT NULL DEFAULT 50,
    active      BOOLEAN     NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_slot_time CHECK (end_time > start_time)
);

CREATE TABLE orders (
    id                BIGSERIAL PRIMARY KEY,
    order_number      VARCHAR(30)   NOT NULL UNIQUE,
    user_id           BIGINT        NOT NULL REFERENCES users(id),
    status            VARCHAR(30)   NOT NULL,
    payment_method    VARCHAR(20)   NOT NULL,
    payment_status    VARCHAR(20)   NOT NULL,
    subtotal          NUMERIC(10,2) NOT NULL,
    discount          NUMERIC(10,2) NOT NULL DEFAULT 0,
    delivery_charge   NUMERIC(10,2) NOT NULL DEFAULT 0,
    total             NUMERIC(10,2) NOT NULL,
    coupon_code       VARCHAR(30),
    ship_name         VARCHAR(120)  NOT NULL,
    ship_phone        VARCHAR(15)   NOT NULL,
    ship_line1        VARCHAR(200)  NOT NULL,
    ship_line2        VARCHAR(200),
    ship_landmark     VARCHAR(120),
    ship_city         VARCHAR(80)   NOT NULL,
    ship_district     VARCHAR(80)   NOT NULL,
    ship_state        VARCHAR(60)   NOT NULL,
    ship_pincode      VARCHAR(6)    NOT NULL,
    delivery_date     DATE          NOT NULL,
    delivery_slot_id  BIGINT        REFERENCES delivery_slots(id),
    slot_label        VARCHAR(60),
    same_day          BOOLEAN       NOT NULL DEFAULT FALSE,
    notes             VARCHAR(500),
    cancel_reason     VARCHAR(255),
    created_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created ON orders(created_at DESC);
CREATE INDEX idx_orders_slot_date ON orders(delivery_date, delivery_slot_id);

CREATE TABLE order_items (
    id            BIGSERIAL PRIMARY KEY,
    order_id      BIGINT        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id    BIGINT        REFERENCES products(id) ON DELETE SET NULL,
    product_name  VARCHAR(150)  NOT NULL,
    image_url     VARCHAR(500),
    unit_label    VARCHAR(40),
    unit_price    NUMERIC(10,2) NOT NULL,
    quantity      INT           NOT NULL CHECK (quantity > 0),
    line_total    NUMERIC(10,2) NOT NULL
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

CREATE TABLE order_status_history (
    id          BIGSERIAL PRIMARY KEY,
    order_id    BIGINT      NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status      VARCHAR(30) NOT NULL,
    note        VARCHAR(255),
    changed_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_order_history_order ON order_status_history(order_id);

CREATE TABLE payments (
    id                   BIGSERIAL PRIMARY KEY,
    order_id             BIGINT        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    method               VARCHAR(20)   NOT NULL,
    status               VARCHAR(20)   NOT NULL,
    amount               NUMERIC(10,2) NOT NULL,
    currency             VARCHAR(3)    NOT NULL DEFAULT 'INR',
    razorpay_order_id    VARCHAR(60),
    razorpay_payment_id  VARCHAR(60),
    razorpay_signature   VARCHAR(200),
    failure_reason       VARCHAR(255),
    created_at           TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_payments_order ON payments(order_id);
CREATE UNIQUE INDEX uk_payments_rzp_order ON payments(razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;

CREATE TABLE banners (
    id             BIGSERIAL PRIMARY KEY,
    title          VARCHAR(120) NOT NULL,
    subtitle       VARCHAR(255),
    image_url      VARCHAR(500),
    link_url       VARCHAR(300),
    bg_color       VARCHAR(20)  DEFAULT '#2e7d32',
    display_order  INT          NOT NULL DEFAULT 0,
    active         BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
