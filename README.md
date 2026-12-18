# LOOPER LEAP — India-only storefront

Private Next.js storefront for LOOPER LEAP. Phase 1 is restricted to India: INR pricing, Indian delivery addresses and six-digit PIN codes, and the Baby, Boys, Girls and Maternity collections.

## Implemented application areas

- Storefront home, catalogue, product details, product image gallery and size selection.
- Browser cart, India-only checkout and Cash on Delivery order creation.
- Supabase-backed customer sessions, account order history, order cancellation and tracking-number display.
- Admin product, image, inventory, order and customer workflows.
- Razorpay server routes for order creation, signature/capture verification, webhook processing, retry/idempotency safeguards and admin reconciliation.
- Coupon validation and administration, newsletter consent/preferences and marketing events.
- Wishlist, GST invoice generation/retrieval, and customer return-request/admin settlement-record workflows.
- India-only SEO metadata, sitemap and robots configuration.

The presence of application code does **not** mean the corresponding external service or database feature is activated or operational. In particular, Razorpay sandbox verification remains pending; database migrations are source files only until separately reviewed and approved; shipping carrier booking/live tracking is not evidenced as integrated; refund settlement recording does not itself send money or call Razorpay.

## Local development

Requires Node.js 20+.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Configure the Supabase URL and public anon key, server-only service-role key, and an allowlist of verified admin emails.
4. Run `npm test` and `npm run build`.
5. Start local development with `npm run dev`.

Keep `SUPABASE_SERVICE_ROLE_KEY`, Razorpay secrets and all other private credentials server-side. Never commit secrets or use a `NEXT_PUBLIC_` prefix for them.

## Database and payment activation gates

Review the SQL files in `supabase/migrations/` against the actual database schema before any execution. These files are not proof that migrations have been applied. Do not apply migrations to Production without a verified backup and explicit approval.

Razorpay requires the Stage 10 and Stage 10.1 migrations, server-only Test Mode credentials, configured webhook events and genuine end-to-end sandbox verification. Do not enable live payments until success, failure, retry, webhook idempotency and reconciliation are verified.

GST invoicing requires verified seller GST details, HSN/GST values and the approved GST migration. Return/refund status records are administrative evidence only; a recorded refund reference does not initiate or prove an external money transfer.

## India-only scope

UAE and Saudi Arabia storefronts, AED/SAR pricing, international checkout and market switching are excluded from Phase 1. Historical database fields are preserved; they must not be used in the India storefront.

## Release safety

The working branch is `feature/india-only-storefront-phase1`. Development changes and CI checks do not authorize a Production database change, merge to `main`, Vercel Preview/Production deployment, live payment, real refund or paid-plan purchase. Each requires its own explicit approval.

## Main routes

`/` home · `/shop` catalogue · `/product/[slug]` product · `/cart` · `/checkout` · `/account` · `/account/orders` · `/account/returns` · `/wishlist` · `/admin` · `/admin/coupons` · `/admin/invoices` · `/track-order`
