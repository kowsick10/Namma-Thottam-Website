# Namma Thottam — *Go Natural... Live Healthy...*

A full-stack quick-commerce website for natural and traditional products across Tamil Nadu: natural sweets,
banana leaves, coconuts, fresh vegetables, wood-pressed oils, heritage rice, organic and farm-fresh products.

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router 7, Axios, Recharts, react-hot-toast, lucide-react |
| Backend | Java 17+, Spring Boot 3.5, Spring Security, Spring Data JPA, Bean Validation, Flyway |
| Database | PostgreSQL (tested setup: PostgreSQL 17/18) |
| Auth | JWT (jjwt 0.12), BCrypt (strength 12), roles `ROLE_ADMIN` / `ROLE_CUSTOMER` |
| Payments | Razorpay Orders API + Checkout.js, server-side HMAC signature verification + webhook |
| Build / test | Maven, npm, JUnit 5 + Mockito, Postman |

---

## 1. Architecture

```
 Browser (React SPA, Vite)                        Razorpay
 ├─ Customer site  /                                 ▲   │ webhook (HMAC signed)
 └─ Admin console  /admin  (lazy loaded)             │   ▼
        │  Axios + JWT (Authorization: Bearer)   ┌──────────────────────────────────┐
        └───────────── /api/** ─────────────────►│ Spring Boot REST API (port 8080) │
                       /uploads/** (images)       │ controller → service → repository│
                                                  │ security (JWT filter, roles)     │
                                                  │ Flyway migrations, scheduler     │
                                                  └───────────────┬──────────────────┘
                                                                  │ JPA / Hibernate
                                                           PostgreSQL (namma_thottam)
```

* **Cart**: guests keep a cart in `localStorage`; after login it is merged into the server cart (`carts`, `cart_items`).
  Every price is re-calculated on the server; the browser never sends prices.
* **Checkout**: address → PIN-code serviceability → slot availability (cutoff, prep time, capacity) → stock is reserved
  atomically (`UPDATE ... WHERE quantity >= ?`) → order is created → COD or Razorpay.
* **Razorpay**: the server creates the Razorpay order with the **secret key**; the browser only gets the public key id.
  The payment is marked `PAID` (order → `CONFIRMED`) **only** after the HMAC-SHA256 signature is verified on the
  server or a signed webhook arrives. Unpaid online orders are auto-cancelled after 30 minutes and their stock released.
* **Same-day delivery**: offered only for serviceable PIN codes whose zone allows same day, **before the zone's
  cutoff time**, and only for slots that start after the preparation time. Otherwise customers see next-day slots.

## 2. Folder structure

```
Namma Thottam/
├── README.md                          ← this file
├── docker-compose.yml                 ← optional PostgreSQL in Docker
├── website logo.png                   ← original logo (copied to frontend/public/logo.png)
├── database/
│   ├── 00_create_database.sql         ← CREATE DATABASE namma_thottam
│   ├── 01_schema.sql                  ← copy of Flyway V1 (tables, FKs, indexes)
│   └── 02_seed_data.sql               ← copy of Flyway V2 (sample categories, 44 products, PIN codes, slots, coupons, banners)
├── postman/
│   └── Namma-Thottam.postman_collection.json
├── backend/                           ← Spring Boot (Maven)
│   ├── pom.xml
│   ├── .env.example                   ← copy to backend/.env
│   └── src/
│       ├── main/java/com/nammathottam/
│       │   ├── NammaThottamApplication.java
│       │   ├── config/      AppProperties, ClockConfig, WebConfig, DataInitializer (creates admin)
│       │   ├── security/    SecurityConfig, JwtService, JwtAuthenticationFilter, UserPrincipal,
│       │   │                CustomUserDetailsService, JsonSecurityHandlers, CurrentUser
│       │   ├── entity/      User, Role, Address, Category, Product, ProductImage, Inventory, Cart, CartItem,
│       │   │                Order, OrderItem, OrderStatusHistory, Payment, Coupon, DeliveryZone, DeliverySlot,
│       │   │                Banner, PasswordResetToken + enums
│       │   ├── repository/  Spring Data JPA repositories
│       │   ├── dto/         request/response records (AuthDtos, CatalogDtos, CartDtos, OrderDtos, ...)
│       │   ├── service/     AuthService, UserService, CategoryService, ProductService, InventoryService,
│       │   │                CartService, CouponService, DeliveryService, OrderService, PaymentService,
│       │   │                RazorpayGateway, AdminService, BannerService, FileStorageService, NotificationService
│       │   ├── controller/  public + customer REST controllers
│       │   │   └── admin/   admin-only REST controllers
│       │   ├── exception/   ApiException hierarchy + GlobalExceptionHandler (JSON errors)
│       │   └── util/        DtoMapper, MoneyUtil, HmacUtil, SlugUtil, ValidationPatterns
│       ├── main/resources/
│       │   ├── application.yml
│       │   └── db/migration/  V1__schema.sql, V2__seed_data.sql
│       └── test/java/com/nammathottam/service/   35 unit tests
└── frontend/                          ← React (Vite)
    ├── package.json, vite.config.js, index.html, .env.example
    ├── public/logo.png
    └── src/
        ├── main.jsx, App.jsx (routes), index.css (theme)
        ├── api/        client.js (Axios + JWT), services.js (every endpoint)
        ├── context/    AuthContext, LocationContext (PIN code), CartContext (guest + server cart)
        ├── hooks/      useRazorpay.js
        ├── utils/      format.js
        ├── components/ ui, layout (Header, Footer, SearchBar, LocationModal), ProductCard, ProductRail,
        │               QuantityControl, BannerCarousel, CategoryGrid, AddressForm, BillSummary, OrderTimeline, ...
        ├── pages/      Home, ProductListing, SearchResults, ProductDetails, Cart, Checkout,
        │               PaymentSuccess, PaymentFailure, StaticPage, NotFound,
        │               auth/ (Login, Register, ForgotPassword, ResetPassword),
        │               account/ (Profile, MyOrders, OrderTracking, Addresses, PaymentHistory)
        └── admin/      AdminLogin, AdminLayout, Dashboard, Products, Categories, Orders, Customers,
                        Inventory, Delivery, Coupons, Payments, Banners, Reports, charts
```

## 3. Database design

Tables: `users`, `roles`, `user_roles`, `password_reset_tokens`, `addresses`, `categories`, `products`,
`product_images`, `inventory`, `carts`, `cart_items`, `orders`, `order_items`, `order_status_history`, `payments`,
`coupons`, `delivery_zones`, `delivery_slots`, `banners`.

Highlights: unique slugs/emails/codes/PIN codes, `CHECK` constraints on prices, quantity and slot times,
FK cascades for owned rows (cart items, images, order items), `ON DELETE SET NULL` from order items to products
(order history survives), indexes on search/filter columns, and a partial unique index on Razorpay order ids.
Orders store a **snapshot** of the shipping address and item prices.

## 4. Run locally in VS Code

### Prerequisites
* **JDK 17 or newer** (`java -version`), **Maven 3.9+** (`mvn -v`), **Node.js 20.19+** (`node -v`)
* **PostgreSQL** 14+ running on `localhost:5432` (or `docker compose up -d` from the project root)
* VS Code extensions (suggested automatically from `.vscode/extensions.json`): Extension Pack for Java, Spring Boot Extension Pack, Tailwind CSS IntelliSense

### Step 1 – Create the database
```bash
psql -U postgres -f database/00_create_database.sql
```
(On Windows: *SQL Shell (psql)* or pgAdmin → Query Tool → run `CREATE DATABASE namma_thottam;`.)
Tables and sample data are created automatically by **Flyway** on first backend start.

### Step 2 – Configure the backend
```bash
cd backend
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
```
Edit `backend/.env`:
* `NT_DB_PASSWORD` – your PostgreSQL password
* `NT_JWT_SECRET` – generate one: `openssl rand -base64 48`
  (PowerShell: `[Convert]::ToBase64String((1..48 | % { Get-Random -Max 256 }))`)
* `NT_ADMIN_EMAIL` / `NT_ADMIN_PASSWORD` – the admin account created on first start
* `NT_RAZORPAY_KEY_ID` / `NT_RAZORPAY_KEY_SECRET` – test keys from <https://dashboard.razorpay.com/app/keys>
  (leave empty to run with Cash on Delivery only – online payment will show a friendly "not available" message)

`backend/.env` is loaded automatically by Spring Boot (from `backend/` or the project root) and is git-ignored.
All variables use the `NT_` prefix so generic machine-wide variables such as `DB_URL` or `JWT_SECRET`
belonging to other projects cannot hijack this app.

### Troubleshooting
| Symptom | Fix |
|---|---|
| `JwtService ... NT_JWT_SECRET is not configured / too short` | Put a secret of 32+ random bytes in `NT_JWT_SECRET` (Base64, URL-safe Base64 or a long random string). |
| Backend connects to the wrong database | An OS environment variable `NT_DB_URL` overrides `.env`; check with `echo $env:NT_DB_URL` (PowerShell). |
| `FATAL: database "namma_thottam" does not exist` | Run Step 1. |
| `Found another Vite dev process ... (PID nnnn)` | A dev server is already running. Use it at <http://localhost:5173>, or stop it: `Stop-Process -Id nnnn` (PowerShell) and run `npm run dev` again. |
| `Port 8080 was already in use` | Another backend instance is running: `Get-NetTCPConnection -LocalPort 8080` → `Stop-Process -Id <OwningProcess>`. |

### Step 3 – Start the backend (port 8080)
```bash
cd backend
mvn spring-boot:run
```
or in VS Code open `NammaThottamApplication.java` → **Run**. Check <http://localhost:8080/api/health>.

### Step 4 – Start the frontend (port 5173)
```bash
cd frontend
npm install
npm run dev
```
Open <http://localhost:5173>. The Vite dev server proxies `/api` and `/uploads` to the backend, so no CORS setup
is needed locally. (`frontend/.env.example` documents the optional variables for production builds.)

### Step 5 – Try it
* Customer site: pick PIN **600017** (T. Nagar) for same-day delivery, add items, register, checkout.
  Try PIN **620001** (next-day only) or **560001** (outside Tamil Nadu → not serviceable).
* Coupons: `WELCOME10`, `GONATURAL50`, `PONGAL20`.
* Admin: <http://localhost:5173/admin/login> with `NT_ADMIN_EMAIL` / `NT_ADMIN_PASSWORD`.
* Razorpay test payment: use test card `4111 1111 1111 1111`, any future expiry, any CVV, or UPI id `success@razorpay`.
* Forgot password without SMTP: the reset link is printed in the backend console.

### Run the tests
```bash
cd backend && mvn test        # 35 tests: coupons, delivery/cutoff rules, cart pricing, orders, payments, JWT
cd frontend && npm run build  # production build
```

### Postman
Import `postman/Namma-Thottam.postman_collection.json`. Run **Auth → Register/Login** (the token is saved
automatically), **Delivery → Delivery slots**, **Profile → Add address**, then **Orders → Place order (COD)**.
For admin calls run **Admin → Admin login** first (update `adminEmail`/`adminPassword` collection variables).

## 5. Razorpay webhook (recommended for production)
Dashboard → Settings → Webhooks → URL `https://<your-api-domain>/api/payments/webhook`, events
`payment.captured`, `payment.failed`, `order.paid`, secret = `NT_RAZORPAY_WEBHOOK_SECRET`. The webhook confirms payments
even if the customer closes the browser before the callback. For local testing expose port 8080 with a tunnel (e.g. ngrok).

## 6. API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `/login`, `/admin/login`, `/forgot-password`, `/reset-password`, `GET /api/auth/me` |
| Catalog (public) | `GET /api/home`, `/api/categories[/{slug}]`, `/api/products?q&category&minPrice&maxPrice&inStock&sort&page&size`, `/api/products/suggest?q`, `/api/products/{slug}[/related]`, `/api/banners`, `/api/coupons` |
| Delivery (public) | `GET /api/delivery/check?pincode`, `GET /api/delivery/slots?pincode` |
| Profile | `GET/PUT /api/users/me`, `PUT /api/users/me/password`, `GET/POST /api/users/me/addresses`, `PUT/DELETE /api/users/me/addresses/{id}`, `PUT .../{id}/default`, `GET /api/users/me/payments` |
| Cart | `GET/DELETE /api/cart`, `POST /api/cart/items`, `PUT/DELETE /api/cart/items/{productId}`, `POST /api/cart/merge`, `POST/DELETE /api/cart/coupon` (all accept `?pincode=`) |
| Orders | `POST /api/orders`, `GET /api/orders`, `GET /api/orders/{orderNumber}`, `POST /api/orders/{orderNumber}/cancel` |
| Payments | `POST /api/payments/razorpay/order`, `/verify`, `/failure`, `POST /api/payments/webhook` |
| Admin (ROLE_ADMIN) | `/api/admin/dashboard`, `/reports/sales`, `/products` (+ `/{id}/images`), `/categories`, `/banners`, `/uploads`, `/inventory`, `/orders` (+ `/{id}/status`, `/{id}/refund`), `/payments`, `/customers` (+ `/{id}/status`), `/delivery/zones`, `/delivery/slots`, `/coupons` |

Errors are always JSON: `{ timestamp, status, error, message, path, fieldErrors }`.

## 7. Security notes
* Passwords hashed with BCrypt; JWT signed with HS256 using a ≥256-bit secret from the environment.
* Admin APIs are protected twice: URL rule `/api/admin/** → ROLE_ADMIN` and `@PreAuthorize` on every admin controller.
* The JWT filter reloads the user on every request, so disabling a customer takes effect immediately.
* Secrets only come from environment variables (`backend/.env`); nothing secret is in the frontend bundle.
* Uploads accept only JPG/PNG/WEBP/GIF up to 5 MB, verified by magic bytes, stored with random names.
* Forgot-password never reveals whether an e-mail exists; reset tokens are single-use and expire in 30 minutes.
* CORS allow-list from `NT_CORS_ALLOWED_ORIGINS`. For production serve over HTTPS and set `NT_FRONTEND_URL`.

## 8. Deploying (Vercel + Render)
Vercel can host only the frontend; the Spring Boot backend runs on Render (or any Docker host).
Follow **[DEPLOYMENT.md](DEPLOYMENT.md)** – it uses `render.yaml`, `backend/Dockerfile` and `frontend/vercel.json`.

## 9. Production build
```bash
cd backend && mvn clean package && java -jar target/namma-thottam-backend-1.0.0.jar
cd frontend && VITE_API_BASE_URL=https://api.example.in/api VITE_ASSET_BASE_URL=https://api.example.in npm run build
```
Serve `frontend/dist` from any static host with SPA fallback to `index.html`.
