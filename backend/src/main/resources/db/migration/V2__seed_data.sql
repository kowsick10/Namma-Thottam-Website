-- =====================================================================
-- Namma Thottam - sample data for local testing
-- The ADMIN user is NOT created here; it is created at start-up from the
-- ADMIN_EMAIL / ADMIN_PASSWORD environment variables (no hardcoded passwords).
-- =====================================================================

INSERT INTO roles (name) VALUES ('ROLE_ADMIN'), ('ROLE_CUSTOMER');

INSERT INTO categories (name, slug, description, icon, display_order) VALUES
('Natural Sweets',              'natural-sweets',   'Jaggery, palm sugar and traditional sweets made without refined sugar', '🍯', 1),
('Banana Leaves',               'banana-leaves',    'Fresh banana leaves for meals, functions and festivals',              '🍃', 2),
('Fresh Coconuts',              'fresh-coconuts',   'Tender coconuts, mature coconuts and coconut products',               '🥥', 3),
('Fresh Vegetables',            'fresh-vegetables', 'Farm fresh, pesticide free vegetables harvested daily',               '🥬', 4),
('Natural Oils',                'natural-oils',     'Wood pressed (chekku) oils - gingelly, groundnut and coconut',         '🫙', 5),
('Traditional Rice and Grains', 'rice-grains',      'Heritage rice varieties, millets and pulses',                         '🌾', 6),
('Organic Products',            'organic-products', 'Certified organic staples, spices and powders',                       '🌿', 7),
('Farm Fresh Products',         'farm-fresh',       'Country eggs, curd, ghee, honey and more straight from the farm',     '🥚', 8);

INSERT INTO products (name, slug, description, category_id, price, discount_price, unit_quantity, unit, best_seller, todays_special, recommended, created_at)
SELECT v.name, v.slug, v.descr, c.id, v.price, v.dprice, v.uq, v.unit, v.bs, v.ts, v.rec, CURRENT_TIMESTAMP - (v.age || ' days')::interval
FROM (VALUES
 -- Natural Sweets
 ('Organic Palm Jaggery (Karupatti)', 'palm-jaggery-karupatti', 'Pure palm jaggery from Thoothukudi, rich in iron and minerals. No chemicals, no added sugar.', 'natural-sweets', 320.00, 289.00, 500.00, 'GRAM', TRUE, TRUE, TRUE, 20),
 ('Sugarcane Jaggery Powder', 'sugarcane-jaggery-powder', 'Chemical free nattu sakkarai powder, perfect replacement for white sugar.', 'natural-sweets', 120.00, 105.00, 500.00, 'GRAM', TRUE, FALSE, TRUE, 18),
 ('Kovilpatti Kadalai Mittai', 'kovilpatti-kadalai-mittai', 'Traditional groundnut candy made with jaggery, crisp and wholesome.', 'natural-sweets', 90.00, NULL, 250.00, 'GRAM', TRUE, FALSE, FALSE, 15),
 ('Ellu Urundai (Sesame Balls)', 'ellu-urundai', 'Hand rolled sesame and jaggery balls - a healthy evening snack.', 'natural-sweets', 110.00, 99.00, 250.00, 'GRAM', FALSE, TRUE, TRUE, 4),
 ('Panam Kalkandu (Palm Candy)', 'panam-kalkandu', 'Crystallised palm sugar, soothing for throat and great with milk.', 'natural-sweets', 180.00, 165.00, 250.00, 'GRAM', FALSE, FALSE, TRUE, 9),
 ('Thirunelveli Halwa', 'thirunelveli-halwa', 'Ghee rich wheat halwa from Thirunelveli made the traditional way.', 'natural-sweets', 260.00, 240.00, 500.00, 'GRAM', TRUE, FALSE, FALSE, 2),
 -- Banana Leaves
 ('Fresh Banana Leaves - Full', 'banana-leaves-full', 'Large full banana leaves, ideal for weddings and festival feasts.', 'banana-leaves', 120.00, 99.00, 10.00, 'PIECE', TRUE, TRUE, TRUE, 12),
 ('Banana Leaf Cut Pieces', 'banana-leaf-cut-pieces', 'Cleaned and cut banana leaf pieces for daily meals.', 'banana-leaves', 60.00, NULL, 20.00, 'PIECE', TRUE, FALSE, FALSE, 10),
 ('Banana Leaf Bundle (Function Pack)', 'banana-leaf-function-pack', 'Bundle of 100 cut leaves for functions and catering.', 'banana-leaves', 450.00, 399.00, 100.00, 'PIECE', FALSE, FALSE, TRUE, 3),
 ('Banana Flower (Vazhaipoo)', 'banana-flower', 'Fresh banana flower, rich in fibre. Great for poriyal and vadai.', 'banana-leaves', 45.00, 40.00, 1.00, 'PIECE', FALSE, TRUE, FALSE, 1),
 ('Banana Stem (Vazhaithandu)', 'banana-stem', 'Tender banana stem, known for its cooling and detox properties.', 'banana-leaves', 40.00, NULL, 1.00, 'PIECE', FALSE, FALSE, TRUE, 6),
 -- Fresh Coconuts
 ('Tender Coconut (Elaneer)', 'tender-coconut', 'Sweet and refreshing tender coconut from Pollachi farms.', 'fresh-coconuts', 55.00, 49.00, 1.00, 'PIECE', TRUE, TRUE, TRUE, 14),
 ('Mature Coconut', 'mature-coconut', 'Fully mature coconut, ideal for chutney, gravies and sweets.', 'fresh-coconuts', 40.00, 35.00, 1.00, 'PIECE', TRUE, FALSE, FALSE, 14),
 ('Grated Fresh Coconut', 'grated-coconut', 'Freshly grated coconut packed the same day.', 'fresh-coconuts', 70.00, NULL, 250.00, 'GRAM', FALSE, FALSE, TRUE, 5),
 ('Coconut Pack of 5', 'coconut-pack-5', 'Value pack of five mature coconuts.', 'fresh-coconuts', 190.00, 169.00, 5.00, 'PIECE', FALSE, TRUE, FALSE, 7),
 ('Dry Copra', 'dry-copra', 'Sun dried coconut copra for cooking and oil.', 'fresh-coconuts', 160.00, 150.00, 500.00, 'GRAM', FALSE, FALSE, FALSE, 22),
 -- Fresh Vegetables
 ('Country Tomato (Nattu Thakkali)', 'country-tomato', 'Tangy native tomatoes, grown without chemical pesticides.', 'fresh-vegetables', 50.00, 42.00, 1.00, 'KG', TRUE, TRUE, TRUE, 1),
 ('Small Onion (Sambar Vengayam)', 'small-onion', 'Fresh shallots from Perambalur, perfect for sambar.', 'fresh-vegetables', 90.00, 79.00, 1.00, 'KG', TRUE, FALSE, TRUE, 2),
 ('Drumstick (Murungakkai)', 'drumstick', 'Tender drumsticks, freshly harvested.', 'fresh-vegetables', 30.00, NULL, 250.00, 'GRAM', FALSE, TRUE, FALSE, 1),
 ('Brinjal (Kathirikai)', 'brinjal', 'Native purple brinjal for kuzhambu and fry.', 'fresh-vegetables', 60.00, 52.00, 1.00, 'KG', FALSE, FALSE, TRUE, 3),
 ('Lady Finger (Vendakkai)', 'lady-finger', 'Tender lady finger, hand picked.', 'fresh-vegetables', 70.00, 64.00, 1.00, 'KG', FALSE, FALSE, FALSE, 2),
 ('Moringa Leaves (Murungai Keerai)', 'moringa-leaves', 'Iron rich moringa leaves, plucked this morning.', 'fresh-vegetables', 25.00, 20.00, 1.00, 'BUNCH', TRUE, TRUE, TRUE, 0),
 ('Curry Leaves (Karuveppilai)', 'curry-leaves', 'Aromatic fresh curry leaves.', 'fresh-vegetables', 15.00, NULL, 1.00, 'BUNCH', FALSE, FALSE, FALSE, 0),
 -- Natural Oils
 ('Wood Pressed Gingelly Oil', 'wood-pressed-gingelly-oil', 'Cold pressed nallennai extracted in a traditional wooden chekku with palm jaggery.', 'natural-oils', 520.00, 469.00, 1.00, 'LITRE', TRUE, FALSE, TRUE, 25),
 ('Wood Pressed Groundnut Oil', 'wood-pressed-groundnut-oil', 'Pure kadalai ennai from hand picked groundnuts.', 'natural-oils', 360.00, 329.00, 1.00, 'LITRE', TRUE, TRUE, TRUE, 25),
 ('Wood Pressed Coconut Oil', 'wood-pressed-coconut-oil', 'Aromatic coconut oil from sun dried copra.', 'natural-oils', 450.00, 410.00, 1.00, 'LITRE', FALSE, FALSE, TRUE, 21),
 ('Castor Oil (Vilakkennai)', 'castor-oil', 'Cold pressed castor oil for hair care and lamps.', 'natural-oils', 180.00, NULL, 500.00, 'ML', FALSE, FALSE, FALSE, 30),
 ('Deepam Lamp Oil', 'deepam-lamp-oil', 'Blend of five traditional oils for pooja lamps.', 'natural-oils', 220.00, 199.00, 1.00, 'LITRE', FALSE, TRUE, FALSE, 8),
 -- Traditional Rice and Grains
 ('Mappillai Samba Rice', 'mappillai-samba-rice', 'Heritage red rice known for strength and stamina.', 'rice-grains', 140.00, 125.00, 1.00, 'KG', TRUE, FALSE, TRUE, 30),
 ('Karuppu Kavuni Rice', 'karuppu-kavuni-rice', 'Black rice rich in antioxidants, traditionally eaten by royals.', 'rice-grains', 220.00, 199.00, 1.00, 'KG', TRUE, TRUE, TRUE, 28),
 ('Seeraga Samba Rice', 'seeraga-samba-rice', 'Fragrant small grain rice ideal for biryani.', 'rice-grains', 160.00, 149.00, 1.00, 'KG', FALSE, FALSE, TRUE, 27),
 ('Foxtail Millet (Thinai)', 'foxtail-millet', 'Low GI millet, perfect for pongal and upma.', 'rice-grains', 110.00, 99.00, 1.00, 'KG', FALSE, FALSE, FALSE, 6),
 ('Little Millet (Samai)', 'little-millet', 'Fibre rich millet for everyday cooking.', 'rice-grains', 120.00, NULL, 1.00, 'KG', FALSE, FALSE, FALSE, 5),
 ('Finger Millet (Ragi)', 'finger-millet-ragi', 'Calcium rich ragi for kali, koozh and dosa.', 'rice-grains', 80.00, 72.00, 1.00, 'KG', TRUE, FALSE, FALSE, 4),
 -- Organic Products
 ('Organic Turmeric Powder', 'organic-turmeric-powder', 'Erode turmeric, sun dried and stone ground.', 'organic-products', 150.00, 135.00, 250.00, 'GRAM', TRUE, FALSE, TRUE, 16),
 ('Organic Sambar Powder', 'organic-sambar-powder', 'Home style sambar podi with organic spices.', 'organic-products', 130.00, 119.00, 250.00, 'GRAM', FALSE, TRUE, TRUE, 11),
 ('Organic Toor Dal', 'organic-toor-dal', 'Unpolished organic toor dal.', 'organic-products', 190.00, 175.00, 1.00, 'KG', FALSE, FALSE, FALSE, 19),
 ('Rock Salt (Induppu)', 'rock-salt', 'Natural rock salt, unrefined.', 'organic-products', 60.00, NULL, 1.00, 'KG', FALSE, FALSE, FALSE, 13),
 ('Organic Black Pepper', 'organic-black-pepper', 'Bold black pepper from the Western Ghats.', 'organic-products', 210.00, 189.00, 200.00, 'GRAM', FALSE, FALSE, TRUE, 3),
 -- Farm Fresh Products
 ('Country Chicken Eggs (Nattu Kozhi Muttai)', 'country-chicken-eggs', 'Free range country eggs collected daily.', 'farm-fresh', 150.00, 138.00, 6.00, 'PIECE', TRUE, TRUE, TRUE, 0),
 ('A2 Cow Ghee', 'a2-cow-ghee', 'Bilona method ghee from native cow milk.', 'farm-fresh', 850.00, 790.00, 500.00, 'ML', TRUE, FALSE, TRUE, 17),
 ('Wild Forest Honey', 'wild-forest-honey', 'Raw unprocessed honey from the Nilgiris.', 'farm-fresh', 420.00, 389.00, 500.00, 'GRAM', TRUE, FALSE, TRUE, 12),
 ('Fresh Curd (Thayir)', 'fresh-curd', 'Thick set curd from native cow milk.', 'farm-fresh', 60.00, NULL, 500.00, 'ML', FALSE, TRUE, FALSE, 0),
 ('Country Butter (Vennai)', 'country-butter', 'Hand churned white butter.', 'farm-fresh', 180.00, 165.00, 200.00, 'GRAM', FALSE, FALSE, FALSE, 1)
) AS v(name, slug, descr, cat, price, dprice, uq, unit, bs, ts, rec, age)
JOIN categories c ON c.slug = v.cat;

INSERT INTO inventory (product_id, quantity, low_stock_threshold)
SELECT id, CASE WHEN id % 9 = 0 THEN 6 ELSE 40 + (id * 7) % 120 END, 10 FROM products;

INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, valid_from, valid_to, usage_limit, active) VALUES
('WELCOME10', '10% off on your first natural basket (max ₹100)', 'PERCENT', 10, 299, 100, CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP + INTERVAL '365 days', 1000, TRUE),
('GONATURAL50', 'Flat ₹50 off on orders above ₹599', 'FLAT', 50, 599, NULL, CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP + INTERVAL '180 days', NULL, TRUE),
('PONGAL20', '20% off festival special (max ₹200)', 'PERCENT', 20, 999, 200, CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP + INTERVAL '90 days', 500, TRUE);

INSERT INTO delivery_zones (pincode, area_name, district, serviceable, same_day_available, same_day_cutoff, delivery_charge, free_delivery_above, min_order_amount) VALUES
('600001', 'Parrys / George Town', 'Chennai',      TRUE, TRUE,  '16:00', 30, 499, 99),
('600017', 'T. Nagar',             'Chennai',      TRUE, TRUE,  '16:00', 30, 499, 99),
('600020', 'Adyar',                'Chennai',      TRUE, TRUE,  '16:00', 30, 499, 99),
('600040', 'Anna Nagar',           'Chennai',      TRUE, TRUE,  '16:00', 30, 499, 99),
('600042', 'Velachery',            'Chennai',      TRUE, TRUE,  '15:00', 35, 499, 99),
('600091', 'Madipakkam',           'Chennai',      TRUE, TRUE,  '15:00', 35, 599, 99),
('641001', 'Coimbatore Town',      'Coimbatore',   TRUE, TRUE,  '16:00', 30, 499, 99),
('641012', 'Gandhipuram',          'Coimbatore',   TRUE, TRUE,  '16:00', 30, 499, 99),
('641004', 'Peelamedu',            'Coimbatore',   TRUE, TRUE,  '15:00', 35, 499, 99),
('625001', 'Madurai Main',         'Madurai',      TRUE, TRUE,  '15:00', 35, 599, 149),
('625020', 'K. K. Nagar',          'Madurai',      TRUE, TRUE,  '15:00', 35, 599, 149),
('620001', 'Tiruchirappalli Fort', 'Tiruchirappalli', TRUE, FALSE, '14:00', 40, 699, 149),
('636001', 'Salem Town',           'Salem',        TRUE, FALSE, '14:00', 40, 699, 149),
('627001', 'Tirunelveli Town',     'Tirunelveli',  TRUE, FALSE, '14:00', 45, 799, 199),
('638001', 'Erode Town',           'Erode',        TRUE, TRUE,  '14:00', 40, 699, 149),
('613001', 'Thanjavur',            'Thanjavur',    TRUE, FALSE, '14:00', 45, 799, 199),
('632001', 'Vellore',              'Vellore',      FALSE, FALSE, '14:00', 50, 999, 199);

INSERT INTO delivery_slots (label, start_time, end_time, max_orders, active) VALUES
('Morning 7 AM - 10 AM',    '07:00', '10:00', 40, TRUE),
('Late Morning 10 AM - 1 PM','10:00', '13:00', 40, TRUE),
('Afternoon 1 PM - 4 PM',   '13:00', '16:00', 40, TRUE),
('Evening 4 PM - 7 PM',     '16:00', '19:00', 50, TRUE),
('Night 7 PM - 9 PM',       '19:00', '21:00', 30, TRUE);

INSERT INTO banners (title, subtitle, link_url, bg_color, display_order, active) VALUES
('Go Natural... Live Healthy...', 'Farm fresh vegetables, coconuts & banana leaves delivered the same day across Tamil Nadu', '/products', '#2e7d32', 1, TRUE),
('Wood Pressed Oils', 'Traditional chekku oils - up to 15% off this week', '/category/natural-oils', '#795548', 2, TRUE),
('Heritage Rice Festival', 'Mappillai Samba, Karuppu Kavuni & more. Use code PONGAL20', '/category/rice-grains', '#f9a825', 3, TRUE);
