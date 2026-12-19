# LOOPER LEAP Project 1 — Audit Refresh
Date: 2026-12-19
Branch: feature/india-only-storefront-phase1
PR: #29 (draft, open, unmerged)
Scope: India-only Phase 1. This report does not authorize Production changes.

## Verified GitHub CI
- PR head reported by GitHub: 5149e4fc43ef4ecf35fc883170c2c13ee95396b5.
- Storefront CI push run #823 and pull_request run #824 both completed successfully for that exact commit.
- Pull-request run #824 job production-build succeeded.
- Successful steps include Node tests, Storage backup script syntax, migration-order check, full migration chain applied twice to disposable PostgreSQL, Stage 01 API protection tests, Razorpay reservation-first integration tests, GST invoice integration tests, order cancellation/coupon/returns tests, concurrent coupon/stock tests, Next.js production build, browser-bundle service-role scan, and isolated API runtime security tests.
- Combined commit status API returned no separate status rows; the workflow run itself is successful.
- This is automated CI evidence, not authenticated browser acceptance or real payment/shipping proof.

## Vercel Preview
- Latest listed READY deployment for the branch: dpl_3xvei9Q5iEQvHJQEcB1qGPuduNcC.
- Deployment source commit: 7900efe14efb252bd78d6eff4725c8d3d93c5c6e; it adds the storefront view migration to the migration inventory checker.
- The GitHub PR endpoint currently reports head 5149e4fc43ef4ecf35fc883170c2c13ee95396b5. This differs from the Vercel deployment source SHA. Reconcile branch/deployment commit identity before treating Preview as the exact PR-head build.
- Preview URL: https://looper-leap-store-ikgnd3z2e-looper-leap.vercel.app
- SSO/authenticated browser acceptance remains unverified.

## Preview environment isolation
- Non-decrypted Vercel environment metadata shows branch-specific Preview entries for NEXT_PUBLIC_SUPABASE_URL pointing to staging project rkdtxjsqaeztujjhtjvc and a branch-specific staging anon key.
- The branch-specific Preview SUPABASE_SERVICE_ROLE_KEY entry is blank/disabled. Do not run write-capable E2E, payment, image upload, order or inventory tests until a valid staging service-role key is privately configured and the Preview deployment is confirmed to use staging only.
- Razorpay Test Mode key ID and secret entries are present as blank values; webhook secret is not configured. Payment sandbox E2E cannot be completed until credentials are configured privately.
- Production-target Supabase environment entries remain separate; do not decrypt or expose secrets.

## Supabase Advisor review
### Staging project rkdtxjsqaeztujjhtjvc
- Health Advisor: no findings.
- Performance Advisor: three unindexed foreign keys (two on marketing_events, one on payment_intents) and 16 unused-index notices. These are INFO-level review items; do not remove indexes solely because usage is currently zero.
- Security Advisor: 10 RLS-enabled tables have no direct RLS policies: coupon_payment_reservations, coupon_redemptions, invoices, marketing_events, newsletter_subscribers, order_tracking_rate_limits, payment_attempts, payment_checkout_keys, payment_intents and payment_webhook_events.
- No-policy findings can be intentional for service-role-only tables/RPC access, but verify grants and server-only access for each table. Do not add broad client policies just to silence the Advisor.

### Production project twzujqtfoikexapkpczn
- Security Advisor: four payment tables have RLS enabled but no policies (payment_attempts, payment_checkout_keys, payment_intents, payment_webhook_events).
- Leaked-password protection is disabled (WARN). Enablement is a Production Auth configuration change and remains approval-gated.
- No Production database, Auth, Storage, or deployment changes were made during this audit.

## Remaining release blockers
1. Reconcile the Vercel Preview source SHA with the current PR head.
2. Configure a staging-only service-role key privately and verify Preview remains isolated from Production before any write-capable testing.
3. Configure Razorpay Test Mode credentials and webhook secret privately; run payment success/failure/retry/webhook idempotency and reconciliation tests only against staging.
4. Complete authenticated customer/admin mobile and desktop browser acceptance.
5. Review every staging/production RLS-no-policy finding against table grants and service-role-only RPC access; do not weaken RLS.
6. Enable Production leaked-password protection only with explicit Production configuration approval.
7. Verify GST seller details before statutory invoice use and select/configure the India carrier for shipping/tracking acceptance.
8. Confirm backup/rollback evidence and complete final release readiness review.

## Safety record
- No Main merge.
- No Production deployment.
- No Production database migration or write.
- No Production product/order/customer/inventory/storage changes.
- No real payment, refund, or paid-plan action.
- Continue changes only on the Development branch. Production LIVE remains a separate explicit approval step.
