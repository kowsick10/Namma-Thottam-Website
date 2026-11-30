# Deploying Namma Thottam (Vercel + Render)

Vercel hosts **static sites and short serverless functions** - it cannot run a Spring Boot (Java) server.
So the app is deployed in three parts that talk to each other over HTTPS:

```
 Customer browser
      │
      ▼
 Vercel  (React frontend)            https://namma-thottam.vercel.app
      │  VITE_API_BASE_URL
      ▼
 Render  (Spring Boot API, Docker)   https://namma-thottam-api.onrender.com/api
      │  NT_DB_URL
      ▼
 PostgreSQL (Render Postgres or Neon)
```

The two settings that connect everything:

| Where | Variable | Value |
|---|---|---|
| **Vercel** | `VITE_API_BASE_URL` | `https://<your-api>.onrender.com/api` |
| **Render** | `NT_CORS_ALLOWED_ORIGINS` | `https://<your-site>.vercel.app` (no trailing slash) |

If either is missing or wrong, the site loads but shows "Cannot reach the Namma Thottam server".

---

## Step 0 – Push the code to GitHub
```bash
git add .
git commit -m "Deployment configuration for Vercel + Render"
git push
```

## Step 1 – Backend + database on Render
1. Sign in at <https://render.com> with GitHub.
2. **New → Blueprint** → choose the `Namma-Thottam-Website` repository. Render reads `render.yaml` and proposes:
   * `namma-thottam-db` – PostgreSQL (free)
   * `namma-thottam-api` – the Spring Boot API built from `backend/Dockerfile`
3. Fill in the values it asks for:
   * `NT_ADMIN_EMAIL`, `NT_ADMIN_PASSWORD` – your admin login (strong password)
   * `NT_CORS_ALLOWED_ORIGINS` – put `https://localhost` for now; you will update it in Step 3
   * `NT_FRONTEND_URL` – same, update in Step 3
   * `NT_RAZORPAY_*` – Razorpay keys (leave empty to use Cash on Delivery only)
   * `NT_DB_URL` and `NT_JWT_SECRET` are filled automatically.
4. **Apply**. The first build takes ~5-8 minutes. When it is live, open
   `https://<your-api>.onrender.com/api/health` – you should see `{"status":"UP",...}`.
   Copy this backend URL.

> **Using Neon instead of Render Postgres** (Render's free database is deleted after 30 days; Neon's free tier is not):
> create a project at <https://neon.tech>, copy its connection string
> (`postgresql://user:password@ep-xxx.neon.tech/neondb?sslmode=require`) and paste it as `NT_DB_URL` on the
> Render web service. The `postgres://` format is converted automatically - no need to rewrite it as JDBC.

## Step 2 – Frontend on Vercel
1. <https://vercel.com> → **Add New → Project** → import the same repository.
2. **Root Directory: `frontend`** (important – the repository root contains the backend too).
   Framework preset is detected as **Vite** (also set in `frontend/vercel.json`).
3. **Environment Variables** → add
   `VITE_API_BASE_URL` = `https://<your-api>.onrender.com/api`
4. **Deploy**. Copy the site URL, e.g. `https://namma-thottam.vercel.app`.

If you forget step 3 the Vercel build stops with a message explaining exactly what to add - this is
deliberate, so a site that cannot reach its backend is never published.

## Step 3 – Allow the Vercel site to call the backend (CORS)
Render → `namma-thottam-api` → **Environment**:
* `NT_CORS_ALLOWED_ORIGINS` = `https://namma-thottam.vercel.app`
  To also allow Vercel preview deployments add a pattern, comma separated:
  `https://namma-thottam.vercel.app,https://namma-thottam-*.vercel.app`
* `NT_FRONTEND_URL` = `https://namma-thottam.vercel.app` (used in password-reset e-mails)

**Save Changes** – Render redeploys automatically. Open the Vercel site: products should load, and you can
log in at `/admin/login` with the admin account from Step 1.

## Step 4 – Razorpay (optional)
* Put the keys in `NT_RAZORPAY_KEY_ID` / `NT_RAZORPAY_KEY_SECRET` on Render (the secret is never sent to the browser).
* Razorpay Dashboard → Webhooks → URL `https://<your-api>.onrender.com/api/payments/webhook`,
  events `payment.captured`, `payment.failed`, `order.paid`, secret = `NT_RAZORPAY_WEBHOOK_SECRET`.

---

## Troubleshooting

| What you see | Cause / fix |
|---|---|
| Site loads but "Cannot reach the Namma Thottam server" | Check `VITE_API_BASE_URL` on Vercel (must end in `/api`, https). After changing it you must **redeploy** on Vercel – Vite bakes it in at build time. |
| Browser console: `blocked by CORS policy` | `NT_CORS_ALLOWED_ORIGINS` on Render must exactly match the Vercel URL (https, no trailing slash). |
| First request after a while takes ~50 seconds | Render's free plan sleeps after 15 min idle. The frontend waits and retries automatically; a paid plan removes the delay. |
| Refreshing `/cart` or `/admin` gives 404 on Vercel | Root Directory must be `frontend` so `frontend/vercel.json` (SPA rewrites) is used. |
| Uploaded product images disappear after a redeploy | Render's free disk is temporary. Add a Render **Persistent Disk** mounted at `/app/uploads` (paid plans), or keep using the emoji placeholders until you move images to cloud storage. |
| Backend logs `NT_JWT_SECRET is not configured` | The blueprint generates it; if you created the service manually, add `NT_JWT_SECRET` (any 32+ character random string). |
| Backend logs `Connection refused` / `password authentication failed` | `NT_DB_URL` is wrong – copy the **Internal** connection string from Render Postgres (or the Neon string). |

## Other hosts
The backend is a standard Docker image (`backend/Dockerfile`) listening on `$PORT`, so Railway, Fly.io,
Koyeb, Google Cloud Run or a VPS work the same way: set the `NT_*` variables from `backend/.env.example`,
then point `VITE_API_BASE_URL` on Vercel at that URL.
