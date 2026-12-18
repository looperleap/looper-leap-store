# LOOPER LEAP — Stage 01 Project Progress

Last updated: 2026-12-18

## Governing safety rules
- India-only Phase 1: INR, Indian delivery addresses and PIN codes. UAE/Saudi storefronts remain disabled.
- Development code changes only on `feature/india-only-storefront-phase1`.
- No Production Database writes/migrations, Main merge, Production deployment, real payment/refund, paid-plan purchase, or deletion of existing orders/products/customers/images without the relevant separate approval.
- Never expose secrets in chat. Configure credentials privately in provider dashboards.
- Stage 02 requires the exact approval `APPROVE STAGE 02`.

## GitHub
- Repository: `looperleap/looper-leap-store`
- Branch: `feature/india-only-storefront-phase1`
- Latest code commit before this progress checkpoint: `c9660c7df53bf94062703cdf017050dde1e57278`
- PR #29: open, draft, mergeable; no merge performed.
- Last fully green implementation checkpoint: `930d6bb8620dac819f0565f0f9f8ca0ea8c24973` — 60/60 Node tests passed, Stage 10.2 PostgreSQL integration passed, production build compiled, 2/2 CI checks passed.
- Stage 13 GST PostgreSQL integration passed: intra-state CGST/SGST, inter-state IGST, invoice idempotency and missing HSN/GST rejection.
- Stage 11/12/14 PostgreSQL integration passed: COD cancellation restores stock once, paid online cancellation is blocked, coupon calculation/redemption/per-customer limit are enforced, return uniqueness is enforced, and Refunded status requires settlement evidence.
- Product image upload now preserves uploaded objects after ambiguous database errors to avoid deleting files that may already be referenced by a committed product update.
- CI for `c9660c7df53bf94062703cdf017050dde1e57278` passed 2/2 `production-build` checks. `npm test`: 60/60 passed; PostgreSQL 16 integration passed for Stage 10.1/10.2 concurrency, captured/failed webhook idempotency and recovery; Stage 13 GST tax/invoice; Stage 11/12/14 cancellation/coupons/returns; `npm run build` compiled successfully.

## Razorpay retry idempotency — Development implementation
- Added source migration `20261218220000_stage10_2_checkout_reservation_first.sql`.
- Checkout key row lock serializes concurrent retries for each user/key.
- Inventory is reserved before the Razorpay order API is called.
- Creating/Ready/Failed states, a two-minute stale-creation lease, immutable checkout fingerprint, and a unique reservation token protect retry ownership.
- Gateway failure releases the reservation and restores stock; a retry can create a new gateway order.
- Ready retries reuse the same gateway order; Paid retries are rejected.
- Gateway response ID, INR currency and amount are validated before finalization.
- Checkout address/coupon edits invalidate the client retry key.
- PostgreSQL 16 CI test has verified one reservation under concurrent duplicate calls, failure recovery, retry, gateway finalization, captured/failed webhook event idempotency, payment state changes, paid-key rejection, changed-payload rejection and stale-lease recovery.
- Migration is not applied to Supabase Production.

## Other Development changes
- Stage 13 GST migration source was reconstructed to one clean function with valid HSN/GST validation.
- PostgreSQL integration verified intra-state CGST/SGST, inter-state IGST, invoice idempotency and rejection of missing HSN/GST snapshot.
- GST invoice page now uses a horizontally scrollable item table and collapses address blocks on mobile.
- Product image uploads validate slug, file size, MIME and binary signatures before Storage writes.
- Gallery edits detach removed URLs but preserve Storage objects for historical order references; product archival also preserves files.
- Regression coverage includes payment, GST, image validation and mobile invoice layout.

## Supabase — read-only Production inspection
- Project ref: `twzujqtfoikexapkpczn`; dashboard shows `main / PRODUCTION`. Treat as Production.
- No database writes or migrations were executed.
- Migration ledger observed: `20261217103707`, `20261218053749`, `20261218053753`. Ledger/schema drift remains unresolved.
- Actual `payment_checkout_keys` has a composite primary key on `(user_id, checkout_key)` and a unique gateway-order index; Stage 10.2 columns/functions are not applied.
- Actual `order_returns` lacks refund settlement columns. Stage 14 migration is not applied.
- Actual database does not expose Stage 11 cancellation RPC, Stage 12 coupon RPC/tables, or Stage 13 invoices table in the migration ledger.
- RLS is enabled on inspected products, orders, coupons, returns and payment tables. Public SELECT is limited to active products/coupons; customer order SELECT is scoped to `auth.uid()`; service-role policies are present.
- `product-images` bucket is public-read, 8 MB maximum, JPG/PNG/WebP. Server-side service role handles uploads.
- Inspected security-definer payment functions were granted to `service_role`; no anon/authenticated execute grants were observed.
- Supabase Security Advisor warning: leaked-password protection is disabled.
- No Development database branch exists. Backup and rollback readiness have not been verified.

## Vercel
- Project: `looper-leap-store`, ID `prj_KIYEtdJ0mlw67R4CWsXRuGeIVjm1`, Hobby plan.
- Latest known READY Preview is stale: commit `a0fb21...`, deployment `dpl_3oSF5Z4dg78pDAMEaU2i2fMteuQJ`. No deployment exists for current Development HEAD.
- Vercel bot reported `api-deployments-free-per-day` limit exceeded (>100); no paid upgrade is authorized.
- Project reports Node.js `26.x`; app uses Next.js `14.2.25`. Preview runtime compatibility remains unverified.
- Razorpay key ID/secret variables exist for Preview and Development; webhook secret is absent from the last environment-name inspection. Do not decrypt or expose values.
- Production deployment has not been performed.

## Remaining Stage 01 work / blockers
1. Recheck CI on the latest progress-document commit; implementation HEAD `c9660c7...` has 2/2 green CI checks.
2. Finish route-by-route Admin, inventory, returns and desktop/mobile UI review.
3. Obtain a safe Preview for the latest Development HEAD and run browser/device smoke tests; currently blocked by Vercel daily deployment limit (>100 deployments/24h).
4. Configure Razorpay Test Mode webhook secret privately and run genuine sandbox success/failure/retry/webhook/reconciliation E2E on Preview.
5. Apply reviewed Stage 10.2, Stage 11, Stage 12, Stage 13 and Stage 14 migrations only in an approved non-production Supabase database first. Production ledger/schema drift and backup/rollback must be reconciled before any Production migration.
6. Verify GST seller GSTIN/legal name/address/state/PIN and GST-inclusive price basis before enabling invoice issuance.
7. Enable Supabase leaked-password protection in project Auth settings.
8. Confirm the India carrier provider and credentials; current tracking endpoint displays stored tracking numbers, but carrier booking/live tracking integration is not evidenced.
9. Verify Vercel Node runtime compatibility and environment configuration.
10. Present Production readiness and request separate deployment approval. Do not merge/deploy until approved; only then verify the actual live URL.

## Next action
Poll CI for `ddcc7d32dad7b57c509b02fe1f729b5b94290085`; fix any PostgreSQL migration test failures, then continue the remaining safe Development work.