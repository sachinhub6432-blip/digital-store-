# ABHIMAN DIGITAL STORE — Setup, Deployment & Security Guide

Parent Company: **ABHIMAN AI GROUP**  
Tagline: *Create. Discover. Download.*

## 1. Local Installation

```bash
npm install
cp .env.example .env
npm run dev
```

The Express + Vite application starts on `http://localhost:3000`.

## 2. Automated Security Tests

```bash
npm test
```

Covers:
- Salted `scrypt` password hashing & constant-time verification
- Signed Bearer session tokens & tamper/expiry rejection
- Temporary expiring download tokens (`15 min` TTL)
- HMAC-SHA256 webhook signature verification (`X-Razorpay-Signature`)
- Private file path confinement (`path.resolve` + `path.sep`)
- Safe URL scheme validation

## 3. Admin Access (First-Run Claim or Environment Override)

1. Open `/admin` via the **Admin Console** link in the footer.
2. When `ADMIN_PASSCODE` is unset in `.env`, the console shows a **one-time Initial Admin Setup** screen.
3. Creating the first administrator hashes the password server-side with `scrypt` and immediately locks the setup endpoint.
4. For production deployments, set `ADMIN_PASSCODE` and `ADMIN_EMAIL` (plus `SESSION_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`) via environment variables.

## 4. Database Migration (PostgreSQL / Supabase)

The active preview persists data atomically inside server-side storage (`data/store.json`) with private digital files isolated under `storage/private_files/` (never exposed as static assets).  
For external PostgreSQL / Supabase hosting, execute `/migrations/001_initial_schema.sql`, which provisions all 15 normalized tables (`users`, `admin_users`, `categories`, `products`, `product_previews`, `product_files`, `coupons`, `orders`, `order_items`, `payments`, `downloads`, `reviews`, `site_settings`, `audit_logs`, `newsletter_subscribers`, `contact_messages`) with foreign keys, indexes, and RLS enabled.

## 5. Payment Gateway Integration (India)

- `PAYMENT_MODE=test` is enabled by default.
- Orders are calculated exclusively on the server (prices, coupons, GST).
- Frontend confirmation is never trusted; downloads unlock only after HMAC-SHA256 webhook signature verification via `POST /api/webhooks/razorpay`.
- Test-mode checkout explicitly labels transactions `TEST MODE` and exercises the exact same signature verifier.
- Switch to live mode only after merchant onboarding, webhook configuration, and compliance review.

## 6. Security Checklist

- [x] Salted `scrypt` password hashing with `crypto.timingSafeEqual`
- [x] Bearer session tokens held strictly in JS memory (not `localStorage`)
- [x] Role-based access control on all `/api/admin/*` routes
- [x] Sliding-window rate limiting on auth, forms, and API routes
- [x] Server-side `zod` input validation on every endpoint
- [x] Private digital files isolated outside web root, delivered via signed expiring URLs
- [x] Download limits & audit logs enforced per order item
- [x] Preview uploads restricted to PNG/JPG/WEBP (SVG/HTML blocked)
- [x] `X-Content-Type-Options: nosniff` and safe React bindings (no raw HTML injection)
- [x] Zero fake reviews, fake sales counts, or fake customer accounts

## 7. Deploying on Netlify

This repository includes `netlify.toml` and `netlify/functions/api.ts`:

1. Push the repository to GitHub (or use the AI Studio GitHub export option).
2. In **Netlify**, choose **Add new site → Import an existing project** and select the repo.
3. Netlify automatically reads `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Functions directory:** `netlify/functions`
4. Add your environment variables under **Site configuration → Environment variables**:
   - `SESSION_SECRET` (random 32+ character string)
   - `ADMIN_PASSCODE` and `ADMIN_EMAIL`
   - `PAYMENT_MODE=test` (switch to `live` only after Razorpay merchant setup)
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
5. **Important for production durability:** Netlify Functions have ephemeral `/tmp` storage. For permanent customer accounts, orders, uploaded assets, and invoices across deployments, connect an external **PostgreSQL / Supabase** database using `/migrations/001_initial_schema.sql` and private object storage (Supabase Storage or S3).

