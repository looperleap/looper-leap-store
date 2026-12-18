# LOOPER LEAP — Stage 01 Project Progress

Last updated: 2026-12-18

## Governing execution rules
- Stage 01 is a continuous implementation, integration, testing, and readiness phase — not audit-only.
- Work on GitHub development branch only: `feature/india-only-storefront-phase1`.
- India-only Phase 1: INR, Indian delivery addresses/PIN codes; UAE and Saudi storefronts remain disabled.
- Do not change Supabase Production data/schema or run Production migrations without separate explicit user approval.
- Do not merge to `main` or deploy to Production until all readiness checks pass and the user separately approves Production deployment.
- No paid plan purchases, real charges, refunds, or money movement.
- Never expose or request secrets in chat. User enters secrets privately in provider dashboards.
- After Stage 01 completion, report evidence and stop. Stage 02 requires the exact user approval: `APPROVE STAGE 02`.

## Repository
- Repository: `looperleap/looper-leap-store`
- Development branch: `feature/india-only-storefront-phase1`
- Latest Development HEAD at this checkpoint: `a0adfd28510b96e972993efbe70531c93fc704db`
- PR: #29 (open, draft, mergeable; head tracks Development branch).
- Latest CI for `1d726dffe2f69ff921de4ceabc33da3a3450d2e0`: 2/2 `production-build` checks passed. CI for commit `29425000d62e0d7ccc6e589f0240468915628115` passed 2/2. CI for `c8a170c50f7cc97a4568d5f2d72f23c830f0501e` passed 2/2. CI for current HEAD `a0adfd28510b96e972993efbe70531c93fc704db` passed 2/2 `production-build` checks. `npm test`: 60/60 passed; PostgreSQL Stage 10.2 integration test passed; `npm run build` compiled successfully.n-build` checks. This includes `npm test` and `npm run build`.
- Previous commit `4b43cec517f83179300dfb41d04e1c0e3dc234f1` includes compatibility fixes for customer/admin returns APIs when refund columns are absent. Refunded status is blocked until refund settlement columns exist.

## Supabase
- Project: `looper-leap-store`
- Project ref: `twzujqtfoikexapkpczn`
- Dashboard screenshot showed branch `main`, environment `PRODUCTION`; treat as Production.
- Read-only inspection only so far; no database writes/migrations performed.
- Migration ledger observed: `20261217103707`, `20261218053749`, `20261218053753`.
- `order_returns` base table lacks refund settlement fields expected by the complete returns/refunds workflow.
- GST invoice migration not yet verified as applied; source was reconstructed to a single clean function after CI exposed duplicated/truncated SQL fragments.
- Stage 10.2 reservation-first migration is source-only and not applied to Supabase; Production schema was not modified.
- Schema/migration ledger reconciliation remains necessary before any migration.
- Confirm backup and rollback capability before proposing Production schema changes.
- Read-only SQL audit: RLS enabled on products, orders, coupons, returns and payment tables. Public SELECT is limited to active products and active coupons; customer SELECT on orders is constrained by `auth.uid()`; service_role has operational policies.
- Storage bucket `product-images` is public-read, limited to 8 MB and JPG/PNG/WebP; no Storage policies were returned by `pg_policies` (public reads are via bucket setting; uploads use server-side service role).
- Security-definer payment functions currently granted only to `service_role`; no anon/authenticated execute grant was observed in the routine privilege listing.
- Supabase Security Advisor warning: leaked-password protection is disabled; dashboard configuration action remains pending.

## Vercel
- Project: `looper-leap-store`, ID `prj_KIYEtdJ0mlw67R4CWsXRuGeIVjm1`.
- Team: `looper-leap`.
- Current Development branch deployments are intentionally skipped by the protected-branch ignored build step.
- Latest READY deployment previously observed was an older commit (`00ebf351...`); no current latest-commit Preview verification yet.
- Razorpay key ID/secret exist for Preview and Development only; Production Razorpay credentials and webhook secret were not present in last environment-name inspection.
- Supabase URL/service-role environment variable names exist across environments; never decrypt or expose values.
- Production deployment has not been performed.

## Completed / evidence so far
- Development branch India-only changes and test coverage already exist.
- Commit `75a04ba...`: storefront metadata schema compatibility test.
- Commit `4b43cec...`: customer/admin returns API fallback for base schema; CI 2/2 passed.
- Reviewed Razorpay create-order, verify, webhook, reconciliation, payment hardening migration source.
- Commit `1f2e5d6...` / `89e440e...`: failed-payment webhook amount normalization and regression coverage.
- Commit `c2acdb6e0bb47c0cd52f264904165f2a3ebe0ad0`: repaired malformed HSN validation block in Stage 13 GST invoice SQL source.
- Commit `29425000d62e0d7ccc6e589f0240468915628115`: reconstructed the GST migration to one complete function with valid HSN/GST checks; 2/2 CI checks passed.
- Stage 10.2 source migration `20261218220000_stage10_2_checkout_reservation_first.sql`: DB row lock on `(user_id, checkout_key)`, stock reservation before Razorpay API call, Creating/Ready/Failed states, 2-minute abandoned-creation lease, failure stock restoration, same-order retry reuse, and Paid-key duplicate prevention.
- Razorpay create-order route now calls `begin_payment_checkout_attempt` before gateway creation, finalizes the actual gateway order afterward, reuses ready attempts, returns an in-progress conflict for concurrent calls, releases stock on gateway failure, and retries DB finalization once.
- Checkout details/coupon changes invalidate the retry key to avoid reusing a reservation for changed delivery or discount data.
- Product image upload now validates product slug and verifies JPG/PNG/WebP binary signatures before writing to Storage. Commit `c8a170c...` passed 2/2 CI checks.
- Regression tests added for reservation-before-gateway order, checkout-key locking/concurrent requests, gateway failure recovery, successful finalization, paid-key duplicate prevention, checkout fingerprint validation, image content validation, and mobile invoice layout.
- Commit `a0adfd2...`: 60/60 Node tests passed; ephemeral PostgreSQL 16 integration verified concurrent duplicate requests serialize to one stock reservation, gateway-failure release restores stock, retry creates a new reservation, gateway finalization succeeds, captured payment transitions to Paid, subsequent retry is blocked, changed checkout payload is rejected, and stale creation lease recovers. `npm run build` compiled successfully; 2/2 CI checks passed.
- Reviewed COD order creation, admin order status transition, customer order tracking, and cancellation safeguards.
- No real Razorpay transaction or refund executed.
- No Production DB changes, merge, or Production deployment.

## Blocking / pending work
1. Re-fetch current branch HEAD and PR #29 status; inspect all CI jobs and logs.
2. Complete route-by-route and UI review; fix issues only on Development branch.
3. Re-run and verify the webhook regression test and full CI after latest commit.
3. Investigate payment idempotency: Razorpay gateway order is currently created before DB idempotency reservation; avoid duplicate charge risk and orphan orders with a tested safe design.
4. Continue final route/UI review and verify all current CI runs after any further code changes.
5. Verify returns migration compatibility and admin/customer UI handling when refund fields are unavailable.
6. Review GST invoice seller/tax assumptions; SQL source is corrected but not applied or executed. Review order invoice API, shipping/tracking workflow, inventory, coupons, auth, storage, image upload, and mobile/desktop UI.
7. Add/run meaningful unit/integration/regression tests; ensure build and CI pass on final HEAD.
8. Obtain/verify a safe Preview deployment for final Development HEAD, then run desktop/mobile smoke tests. Vercel has no deployment for current HEAD; a previous Vercel bot comment reported the free deployment API daily limit exceeded. No paid upgrade is authorized.
9. Review Supabase migration ledger/schema drift and backup/rollback readiness. Stage 10.2, Stage 13 GST, Stage 14 returns/refunds and Stage 12 coupon migrations are not activated in the Production project. Do not apply them without separate explicit approval.
10. Before Production deployment, present final readiness report and ask user for explicit deployment approval. Only after approval merge/deploy and verify live URL.
11. After verified production completion, report commit SHA, Supabase state, Vercel deployment, URL, test evidence, pending issues; stop for Stage 02 approval.

## Next action
Continue final admin/mobile UI, GST and returns workflow review; CI 2/2 passed on `6380527997172dc8b07f84c02cb9eccb774ea734`. Do not execute migrations on Production. Do not execute migrations on Production.