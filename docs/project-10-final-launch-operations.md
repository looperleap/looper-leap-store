# Project 10 – Final Launch & Operations

## Included in this branch
- Liveness endpoint `GET /api/health` returns service status and timestamp only; it does not expose environment or secret configuration.
- Route-level and global error boundaries with customer-safe recovery actions.
- Generated `robots.txt` and `sitemap.xml`; admin, API, account, checkout and cart paths are excluded from crawling.
- Updated `.env.example` for Supabase, admin allowlist, Razorpay and canonical-site configuration. Server secrets are marked server-only.
- GitHub Actions CI runs a Node 20 production build for pushes to this branch and pull requests targeting `main`.
- Launch operations runbook and migration/rollback checklist.
- Fixed Razorpay verification runtime bug: the authenticated Supabase user was referenced before assignment.

## Before production release
1. Review the complete feature branch diff and merge plan. Do not merge without approval.
2. Configure production environment variables from `.env.example` in the hosting provider. Never commit real secrets.
3. Review and apply database migrations in dependency order: Projects 4, 5, 7, 8 and 9, after checking the actual production schema. Back up first; do not blindly execute migrations.
4. Verify Supabase Auth redirect URLs, admin allowlist, RLS policies, storage policies and server-only service-role secret handling.
5. Configure Razorpay credentials and webhook URL/secret; test successful, failed, duplicate and delayed payment events in test mode before live mode.
6. India checkout only. UAE/Saudi checkout remains disabled until local payment, tax, shipping, customs, returns and legal requirements are approved.
7. Confirm courier workflow, customer support contact, cancellation/refund process, order notifications, invoice/tax setup, privacy/terms/returns pages and consent language.
8. Confirm `NEXT_PUBLIC_SITE_URL`, custom domain, HTTPS, DNS, canonical URLs, robots and sitemap.
9. Run CI build and end-to-end tests: checkout, order lifecycle, admin authorization, tracking, coupons, newsletter opt-in/unsubscribe, analytics and mobile/desktop layouts.
10. Take a database backup and record the deployed commit before release. Deploy only after explicit release approval.

## Operational checks
- Liveness: `GET /api/health` should return HTTP 200 and `{ status: 'ok' }`.
- Monitor hosting build/runtime logs, server error rates, Supabase database/Auth logs, Razorpay dashboard/webhooks, failed orders and stock discrepancies.
- Daily: reconcile paid gateway transactions against recorded orders; inspect pending/failed orders, stock exceptions and shipping exceptions.
- Weekly: review low stock, campaign expiry, newsletter consent/unsubscribe requests, admin allowlist and dependency/security updates.
- Keep an incident log with timestamp, affected order references (not customer secrets), action and resolution.

## Incident and rollback
1. If checkout/payment/order integrity is affected, pause new online payment acceptance in hosting configuration and inform customers. Do not delete or alter records to conceal discrepancies.
2. Capture failing deployment ID, commit SHA, relevant redacted logs and gateway references.
3. Roll back to the last known-good deployment using hosting controls after approval.
4. Reconcile Razorpay payment state and order records before retrying or refunding. A browser error does not prove payment failed.
5. Restore a database only from a verified backup and after assessing newer order impact.
6. Record root cause and corrective action before re-enabling payments.

## Scope and limitations
- This branch does not deploy, execute production migrations, activate live payments, integrate couriers, perform tax/legal review or connect email/SMS providers.
- `/api/health` is a liveness endpoint, not a full database/payment readiness probe.
- Sitemap currently includes homepage, shop and contact only. Product URLs can be added once canonical product URL strategy and published-product query are confirmed.
- Build success and production readiness are not claimed until CI/deployment and end-to-end tests are actually run.
