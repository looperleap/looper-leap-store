# LOOPER LEAP Store

LOOPER LEAP is a Next.js storefront and admin application for India, UAE and Saudi Arabia catalogue experiences. The repository includes product catalogue and inventory management, customer accounts, wishlist/cart, order management, India COD/Razorpay checkout code, manual shipping updates, market pricing, coupons/newsletter foundations and admin analytics.

## Current release boundaries
- India is the only market enabled for checkout. UAE and Saudi Arabia catalogue pricing may be shown, but international checkout remains disabled pending payment, tax, shipping, customs, returns and legal setup.
- Razorpay integration requires production credentials and webhook configuration and must be tested before live use.
- Courier updates are currently manual; no carrier booking or live carrier-event integration is implied.
- Database migrations are stored under `supabase/migrations/`. Review and apply them in dependency order against the target schema; do not assume they have run because files exist in GitHub.
- Feature branches are not production releases. Merge and deploy only after review and explicit release approval.

## Local development
Requires Node.js 20+.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill the required values.
3. `npm run dev`
4. Open `http://localhost:3000`.

`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are server-only secrets. Never commit real credentials or expose them through `NEXT_PUBLIC_` variables.

## Main environment variables
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_EMAILS` (comma-separated allowlist of verified admin emails)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

See `.env.example` and `docs/project-10-final-launch-operations.md`.

## Operations endpoints
- `GET /api/health` – liveness check only; does not confirm database or payment readiness.
- `/robots.txt` and `/sitemap.xml` – generated SEO metadata routes.
- `/admin/analytics` – admin-only analytics dashboard.

## CI
GitHub Actions runs a Node 20 production build for pushes to the Project 10 branch and pull requests targeting `main`. The CI uses placeholder credentials and does not connect to production services.

## Launch procedure
Use the Project 10 operations runbook for migration order, environment setup, checkout verification, monitoring, backup and rollback. Do not deploy or run production database migrations without explicit approval.
