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
- Known implementation checkpoint: `c9660c7df53bf94062703cdf017050dde1e57278`; progress-doc checkpoint: `d5f9a628c7f415ce7f2a978bae5bbd3e45033afa`.
- A later branch commit is evidenced by Vercel deployment source: `00ebf3511fe855563d90fa6338e36587b2b010bf` (size-stock numeric-string fix). Its GitHub Actions push workflow completed successfully. Confirm the live branch HEAD separately before any further write.
- PR #29 remains open and draft. Do not merge.
- For `c9660c7...`, GitHub Actions completed successfully. Previously verified CI: 60/60 Node tests; PostgreSQL 16 integration for Stage 10.1/10.2 retry concurrency, reservation recovery, captured/failed webhook event idempotency; Stage 11/12/14 cancellation/coupons/returns; Stage 13 GST calculations/invoice idempotency; Next.js production build compiled.
- Stage 10.2 reservation-first source migration is `20261218220000_stage10_2_checkout_reservation_first.sql`; not applied to Production.
- Product image API validates slug, file count/size, MIME and binary signatures; ambiguous DB failures preserve uploaded objects. Gallery detach preserves Storage objects for historical references.
- GST invoice UI has responsive party blocks and a horizontally scrollable line-item table. Seller GST/legal particulars still require business-owner verification.

## Vercel — refreshed inspection
- Project `looper-leap-store`, ID `prj_KIYEtdJ0mlw67R4CWsXRuGeIVjm1`, Hobby plan.
- READY deployment `dpl_3oSF5Z4dg78pDAMEaU2i2fMteuQJ` is built from `feature/india-only-storefront-phase1`, commit `00ebf3511fe855563d90fa6338e36587b2b010bf`.
- Build events show Next.js compilation succeeded and static pages generated (21/21). The project is configured for Node.js `26.x`; app dependency is Next.js `14.2.25`. This proves this Preview build completed on the configured runtime, but not full runtime/browser compatibility.
- Browser access through the Preview URL could not be verified from the available browser fetch; project SSO protection is enabled for non-custom domains. Interactive admin/customer browser smoke tests remain outstanding.
- Environment-variable names were inspected without decrypting values. Razorpay key ID and secret are configured for Preview and Development. No Razorpay webhook secret was listed.
- Critical isolation concern: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` environment entries include Preview and Production targets (the Supabase URL/key are shared across targets). Supabase project inspection identifies `twzujqtfoikexapkpczn` as `main / PRODUCTION`. Therefore do not run any write-capable Preview E2E, payment, image upload, order, inventory, or webhook tests until Preview is pointed at an isolated non-Production database and that isolation is verified.
- An earlier Vercel daily deployment quota error was recorded. A later READY Preview exists; do not trigger more deployments unnecessarily.
- Hobby runtime logs query exceeded retention; no inference about absence of runtime errors is made.

## Supabase — read-only Production inspection
- Project ref: `twzujqtfoikexapkpczn`; dashboard identifies `main / PRODUCTION`. No writes or migrations executed.
- Migration ledger: `20261217103707`, `20261218053749`, `20261218053753`. Stage 10.2, Stage 11, Stage 12, Stage 13 and Stage 14 source migrations remain unapplied.
- No Supabase Development branches exist.
- Current schema includes products, orders, order_returns, coupons, payment_intents, payment_checkout_keys, payment_attempts and payment_webhook_events. Production `payment_checkout_keys` has composite PK `(user_id, checkout_key)`; Stage 10.2 reservation state columns/functions are absent. `order_returns` has no refund settlement columns; invoice table and later stage RPCs are absent.
- RLS is enabled on inspected tables. Security Advisor currently reports four payment tables with RLS enabled but no policies (`payment_attempts`, `payment_checkout_keys`, `payment_intents`, `payment_webhook_events`) and leaked-password protection disabled. These require deliberate review/remediation; do not weaken RLS.
- Performance Advisor reports one unindexed FK on `payment_intents.order_id` and five unused indexes. Review only; no schema changes made.
- Backup and rollback readiness are not verified. Do not apply migrations to Production.

## Remaining Stage 01 work / blockers
1. Confirm the current Development branch HEAD and reconcile commits after `c9660c7...` with CI and the progress document.
2. Complete route-by-route Admin Dashboard, inventory and returns review; run product image upload and GST invoice UI tests against an isolated non-Production database.
3. Perform mobile and desktop browser smoke tests. Current Preview URL is READY but browser access is blocked by SSO from this environment; authenticated manual testing is outstanding.
4. Separate Preview/Development Supabase credentials from Production before any write-capable Preview tests. Verify non-Production backup and rollback readiness.
5. Configure Razorpay Test Mode webhook secret privately; confirm keys are Test Mode; then test success, failure, retry, duplicate payment, webhook signature/event idempotency and reconciliation against isolated Preview data only.
6. Review/resolve the four RLS-no-policy Advisor findings and leaked-password protection setting. No security setting was changed.
7. Verify GST seller GSTIN/legal name/address/state/PIN and GST-inclusive price basis before statutory invoice use.
8. Confirm India carrier provider and credentials; live carrier booking/tracking is not evidenced.
9. Vercel Node 26 / Next 14 Preview build succeeded, but browser/runtime smoke verification remains outstanding.
10. Verify backup/rollback, all critical tests and the exact current branch CI. Then provide Production readiness report and request separate explicit Production Deployment approval. Do not merge/deploy before approval.

## Latest verified status
- Progress document's prior CI workflow: success.
- Implementation commit `c9660c7...`: CI success.
- Preview source commit `00ebf351...`: push workflow success; Vercel deployment READY; build compilation and static page generation succeeded.
- No Production DB writes/migrations, Main merge, Production deployment, or paid-plan purchase performed.
- Stage 01 is NOT complete. The isolation, authenticated browser tests, sandbox E2E, backup/rollback and remaining reviews are release blockers.

## Next action
Continue static route, migration, automated-test and security review on the Development branch while the user inspects local Supabase configuration. Use only the existing Local Supabase Docker setup at ₹0; do not create a project/paid branch. Do not start Local services until the configuration and current container state are confirmed. Do not run any Production writes, migrations, merge or deployment.
