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
- GST invoice UI has responsive party blocks and a horizontally scrollable line-item table. Seller legal name, registered address, State Code and PIN still require business-owner verification; GST-inclusive pricing has now been confirmed.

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
7. Verify GST seller GSTIN/legal name/address/state/PIN before statutory invoice use; GST-inclusive price basis is confirmed.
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


## Local-versus-remote migration inventory finding — 2026-12-18
- User-provided Laptop screenshot confirms `supabase/migrations` exists locally but lists only `20261213_001_base_store_tables.sql`. Local PostgreSQL container is Healthy on port 54322; CLI is 3.6.0. Screenshot shows tail of local config with Edge Runtime and Analytics enabled; the complete config/service ports were not captured.
- Remote Development branch migration directory contains 13 SQL files: `20261216_global_catalogue_pricing.sql`, `20261216_product_image_gallery.sql`, `20261216_public_catalogue_column_grants.sql`, `20261216_security_hardening.sql`, `20261216_size_wise_inventory.sql`, `20261217190000_stage12_coupons_marketing.sql`, `20261217193000_stage11_order_cancellation.sql`, `20261217194000_stage10_india_razorpay_payments.sql`, `20261217195000_stage13_gst_invoices.sql`, `20261217200000_stage14_returns_refunds.sql`, `20261217201000_stage10_1_razorpay_hardening.sql`, `20261217_remove_duplicate_indexes.sql`, `20261218220000_stage10_2_checkout_reservation_first.sql`.
- This is a confirmed local checkout versus remote branch file inventory mismatch. Do not apply any SQL. First establish the Laptop's exact Git branch/HEAD and working-tree state before syncing; preserve local changes and data. No local service was started and no database write was performed.
- Static SQL review flags for follow-up in isolated PostgreSQL tests: validate dependency/order across the 13 migrations; check coupon RPC authorization and redemption atomicity under concurrency; validate Stage 10.1/10.2 reservation/release edge cases and retry idempotency; inspect policy/grant coverage for all payment tables and Storage bucket; validate NOT VALID constraints against existing rows before any later validation. These are review/test items, not confirmed defects.
- Remote branch does not contain `supabase/config.toml` (confirmed earlier), while Laptop screenshot shows local config sections. The two workspaces are not yet proven to be the same commit/configuration.


## Remote review continuation — 2026-12-18 19:02 IST
- Re-read the live Development branch ref. HEAD before this progress update: `0ec8e70f6db89ab1e0bef5d19d8f9b0effe21dd8`; PR #29 remains open, draft, and unmerged.
- GitHub Actions `Storefront CI` for that exact HEAD completed with conclusion `success`. Combined commit status endpoint returned no separate status rows. This confirms the configured workflow only; not full application acceptance.
- Reviewed the Razorpay create-order, verify and webhook handlers; shared Razorpay signature/payload helpers; Stage 10 payment migration; Stage 10.1/10.2 hardening source; Stage 11 cancellation RPC; Stage 12 coupon/marketing RPCs and grants; Stage 13 GST invoice migration; Stage 14 return settlement constraints; admin coupons/returns APIs; COD order API; and the PostgreSQL integration test scripts.
- Confirmed the Stage 12 migration explicitly revokes public/anon/authenticated execution from `quote_coupon` and `place_order_with_stock_and_coupon`, granting execution to `service_role`. Stage 10/10.1/10.2 sensitive payment RPCs similarly revoke client-role execution and grant `service_role`.
- Review gap: current CI's Stage 10.2 test uses a purpose-built minimal schema/fixture and applies Stage 10.1 + 10.2; it does not execute the entire production-shaped migration chain from the repository's base schema. The Stage 11–14 and GST scripts likewise use dedicated test fixtures. This is useful isolated logic coverage, but not proof all 13 migrations apply cleanly in sequence to the actual base schema.
- Review gap: Stage 10.2 concurrency tests cover same-key busy/retry/recovery and duplicate webhook event behavior. They do not yet prove coupon quota reservation under simultaneous discounted online checkouts. Because coupon quota/redemption is currently committed at payment completion, concurrent payment attempts could both be initiated against the same remaining coupon allowance; a later capture may then require manual reconciliation. Treat online coupon concurrency as an unresolved payment-release blocker until an isolated integration test and safe reservation design are completed.
- No source-code bug fix is committed in this review checkpoint: the inspected security grants and main payment/cancellation paths had no safe, narrowly scoped patch justified without full-schema/local integration evidence. Do not represent the above test gaps as passed.
- No local Supabase services started; no migrations executed; no Production DB writes; no secrets accessed; no Vercel deployment triggered intentionally; no Main merge; no paid service used. The local checkout remains a separate old `main` snapshot without Git executable; it is not changed.
- Stage 01 remains NOT COMPLETE. Outstanding: exact ordered migration-chain execution on isolated local PostgreSQL, Auth/REST/Storage service verification, full schema RLS/Storage policy review, coupon concurrency safety, authenticated customer/admin browser flows, Razorpay Test Mode credentials + webhook sandbox verification, GST seller details, carrier integration, backup/rollback evidence, and full build/runtime verification for the exact current HEAD.


## Coupon concurrency safety change — 2026-12-18
- Remote branch review confirmed the COD coupon RPC serializes on the coupon row using `SELECT ... FOR UPDATE` before checking quota and recording redemption.
- Online payment flow had a separate gap: coupon eligibility was quoted before payment checkout reservation, while redemption/quota was committed only after gateway capture. Concurrent online attempts could both be started against the final coupon allowance; a later captured payment could fail finalization after money was captured.
- Applied a narrow fail-closed guard in `app/api/payments/create-order/route.js`: online checkout with a coupon now returns HTTP 409 before any Razorpay order is created. Customer can remove coupon or choose COD. No payment gateway call or stock reservation occurs for coupon-bearing online requests.
- This is a protective interim behavior, not a completed online coupon reservation implementation. Automated coverage and CI are still pending.
- Commit: `555c473923c31d5515c3800b57c4406bb8db87cb`.


## Migration-order and coupon-concurrency test additions — 2026-12-18
- Added `scripts/check-migration-order.sh`: verifies the exact 13-file remote migration inventory, deterministic filename order, and key dependency markers for coupon RPCs, payment intent tables, checkout-key table and webhook RPC. It explicitly labels itself as a manifest/dependency-order check, not a full migration-chain apply test.
- Added `scripts/test-stage12-coupon-concurrency-postgres.sh`: creates a dedicated disposable PostgreSQL database, applies only the isolated Stage 11–14 fixture and Stage 12 migration, races two different customers for a one-use coupon, verifies only one order/redemption/usage increment succeeds, verifies stock decreases exactly once, and checks duplicate retry does not decrement stock.
- Updated CI workflow to run both checks on the existing PostgreSQL 16 service. This CI workflow is GitHub Actions only; it does not invoke Vercel deployment.
- The COD coupon RPC's coupon-row lock is the serialization point tested. Online coupon checkout remains fail-closed (HTTP 409) by the earlier guard until coupon quota reservation can be made atomic with payment reservation/capture.
- These changes have been pushed to the requested Development branch only. Automated execution results are pending; do not report tests passed until the exact new HEAD workflow completes.
- Important limitation: the remote branch does not include the local base migration `20261213_001_base_store_tables.sql`. The new checker validates inventory/order/dependency markers, but a full sequential application of all 13 migrations against a faithful base schema is still not proven. Do not apply this chain to Production.
- Authenticated browser tests and non-Production backup/rollback verification remain outstanding. No production data or schema touched; no Main merge, production deployment, or paid service used.


## CI harness correction — 2026-12-18
- Corrected the standalone coupon concurrency shell harness to avoid shell-quote ambiguity in generated JSON payloads and to use a disposable database with automatic cleanup. This is a source-level harness correction; runtime pass/fail is still pending GitHub Actions.
- Corrected the migration manifest's expected C-locale lexical order: `20261217_remove_duplicate_indexes.sql` sorts before the 20261218 Stage 10.2 migration.
- Latest remote Development branch HEAD at documentation update: `07575209de99925c24b7e929d9261cffe33c5539`.
- CI execution for the new commit is pending. The migration manifest check is intentionally not represented as proof of full SQL migration-chain application.


## CI failure triage and harness fix — 2026-12-18
- First new CI run showed the migration-order checker was incorrectly written with literal shell escaping. Corrected its array expansion and corrected the manifest order to match the repository's C-locale filename sort.
- The next CI run reached the new coupon concurrency job and exposed a literal `PGPORT` shell parameter string in the test harness. Replaced that with explicit local PostgreSQL connection defaults (127.0.0.1:5432, postgres user, disposable test DB). No credentials from Production are used.
- These were test-harness defects, not successful test results. The corrected test commit is `34999061f669c23e76929c7afb38f8266a3c5763`; its CI result is pending.
- Earlier CI evidence: existing India-only Node tests passed; migration-order checker initially failed due its own shell bug; coupon concurrency job initially failed before DB creation due its connection environment literal. No actual concurrency assertion has yet been recorded as passing.


## API/security route review and sandbox plan — 2026-12-18
- Additional API routes reviewed: admin orders/products/product-images/customers/invoices/marketing/returns/coupons/payment reconciliation; customer account orders/invoice; customer coupon validation/newsletter/returns/order cancellation; public order tracking; retired legacy admin product-orders endpoint.
- Positive controls observed: admin endpoints use the shared Supabase Auth allowlist guard; account invoice and order history verify bearer tokens and scope rows to the authenticated user; customer return creation verifies ownership and Delivered state, with unique-order conflict handling; product deletion archives rather than deletes; product image upload checks admin auth, count/size/MIME and file signatures, and retains objects after ambiguous write errors; the legacy shared-password order endpoint returns HTTP 410.
- Review findings/blockers: public `/api/track-order` accepts order UUID + mobile number without authentication or an evident rate limit. Add edge/API rate limiting or a stronger verified challenge before release to reduce enumeration/brute-force risk. Admin customer listing returns only the first 1,000 Auth users with no pagination; this is a completeness/operations issue. Some admin handlers still return raw database/gateway error messages to authenticated admins; standardize sanitized responses before final release. The attempted lookup of `app/api/admin/payments/route.js` returned 404; do not infer that route exists (reconciliation route exists separately).
- Razorpay Sandbox E2E blockers: Preview/Development Supabase envs are not proven isolated from Production; Preview targets share Production Supabase credentials. A Razorpay webhook secret was not listed in prior env-name inspection. Test-mode key pair/account ownership is not independently verified. No safe non-Production webhook URL and isolated database are currently evidenced. Do not run E2E or payment writes until those blockers are cleared.
- Safe Razorpay Test Mode plan once isolation exists: (1) create a dedicated local/test database from a verified base schema; (2) set only Razorpay Test Mode key ID/secret and webhook secret in a private non-production environment; (3) point the app only to that isolated DB and verify project ref before every test; (4) use sandbox orders/payments only; (5) test success/capture, failed payment then retry, invalid signature, duplicate event ID, repeated captured event, mismatched amount/order/currency, network timeout and reconciliation; (6) assert exactly one order, one stock decrement and one payment-attempt row where expected; (7) verify release/expiry restores stock exactly once; (8) retain logs with secrets redacted. No live credentials, real payments or Production resources.
- Authenticated browser testing remains NOT DONE (Preview SSO access and DB isolation prevent safe write tests). Backup and rollback verification remains NOT DONE; there is no verified non-Production backup artifact/restore rehearsal yet. These are explicit Stage 01 blockers.
- No Production DB change, Main merge, Vercel deployment, real payment, refund or paid service used.


## Admin API error disclosure hardening — 2026-12-18
- Sanitized `app/api/admin/products/route.js` database error responses. API clients no longer receive raw database message, details, hint, Supabase project reference, or service-key format diagnostics. A server-side log retains only the database error code for triage.
- This is a narrow security hardening change; current-head CI is pending.
- Public order tracking remains a release blocker until rate limiting / anti-enumeration controls are implemented and tested. Authenticated browser flows and backup/rollback rehearsal are still outstanding.


## Full migration-chain test implementation — 2026-12-18
- Confirmed CI run #427 for commit `4624f72c67269b40611ff4ce881f044f364d6a82` completed successfully. Its steps passed: India-only tests, migration inventory/order check, Stage 10.2 reservation concurrency, Stage 13 GST integration, Stage 11–14 fixture integration, coupon concurrency/stock consistency, and Next.js production build. This run did not yet apply the full ordered migration chain.
- Added the user-provided base schema migration `20261213_001_base_store_tables.sql` to the Development branch and migration inventory checker.
- Static review found Stage 14's three refund CHECK constraints were added unconditionally, so a duplicate application would fail. Updated that migration to create each constraint only when absent, scoped to `public.order_returns`.
- Added `scripts/test-full-migration-chain-postgres.sh`. It creates a uniquely named disposable PostgreSQL database inside the CI PostgreSQL service, bootstraps only minimal Supabase-compatible `auth`/`storage` schemas and roles, applies the base migration plus all 13 subsequent migrations in explicit filename order, applies the same chain a second time, compares schema-object counts, and asserts required tables/columns/RPCs/RLS/storage bucket. A shell trap drops the disposable database on exit. The script accepts only local PostgreSQL connection settings and contains no Supabase URL/project ref or Production credentials.
- Added the full-chain test to GitHub Actions CI. New workflow run #433 for commit `d19b13f2ed5a2dfbc2f58cb8a9e09251d72ef4f7` was queued at the time of this update. Full-chain runtime outcome is pending; do not claim the chain passed until the exact run completes successfully.
- This is an isolated GitHub Actions PostgreSQL service, not Supabase Production and not the user's local Docker DB. No Production SQL, migrations, writes, Main merge, Vercel deployment, payment, paid service, or local database operation was performed.
- Evidence links: CI run `https://github.com/looperleap/looper-leap-store/actions/runs/50309223165` (run #427, success); new CI run `https://github.com/looperleap/looper-leap-store/actions/runs/50309729371` (run #433, pending at update); full-chain test script `scripts/test-full-migration-chain-postgres.sh`.
- Stage 01 remains NOT COMPLETE. The full-chain run, complete RLS/Storage review, route security review, tracking anti-enumeration control, isolated authenticated browser tests, Razorpay Test Mode E2E, backup/rollback rehearsal, GST seller particulars and carrier integration remain release-gating items.


## Full migration-chain CI failure and correction — 2026-12-18
- CI run #433 for commit `d19b13f2ed5a2dfbc2f58cb8a9e09251d72ef4f7` created a uniquely named disposable PostgreSQL database and successfully applied migrations 1–13 in order through Stage 13 GST. It then stopped at Stage 14 because the newly edited dollar-quote block had an invalid delimiter (`DO $` / `END $`).
- This was a real migration syntax failure, not a Production issue. The CI job failed closed; later integration/build steps were skipped. Its cleanup trap ran and the GitHub PostgreSQL service container was removed.
- Fixed Stage 14's delimiter to the valid tagged form `DO $migration$ ... $migration$`. Commit: `7aa0633a60ae3cdc89eb712ee8e69ac0d8d9fe39`.
- New CI run #437 for that exact commit was queued. Awaiting its full-chain step and overall result; no migration-chain success is claimed yet.
- The disposable test harness uses a GitHub-hosted PostgreSQL 16 service and creates/drops only its own database. It bootstraps minimal `auth.users`, `auth.uid()`, roles, and `storage.buckets` to emulate the Supabase objects referenced by these migrations. This is a controlled compatibility fixture, not a full Supabase Auth/Storage runtime.
- No local Supabase service or local DB was started/touched; no Supabase project API was used; no Production migration/write, Main merge, Vercel deployment, payment/refund, or paid service was used.


## Migration chain passed; follow-on fixture issue — 2026-12-18
- CI run #437, commit `7aa0633a60ae3cdc89eb712ee8e69ac0d8d9fe39`: the full-chain test passed. Evidence in job logs shows all 14 migrations applied in order twice; required schema assertions passed; object counts stayed `54|53|7|50|157`. The disposable DB was `looper_migration_chain_50311409970_3106_14767` and was dropped by the cleanup trap.
- The same CI job then failed in the existing Stage 10.2 test fixture because it attempted unconditional `CREATE ROLE anon`, while the preceding full-chain test correctly created cluster-level Supabase-compatible roles. This was test-fixture non-idempotency, not a migration failure.
- Updated `scripts/stage10-2-postgres-setup.sql` to create `anon`, `authenticated`, and `service_role` only when absent. Commit: `0e09ad33c093d4905b43979a809e6abfa98a75e8`.
- Re-run CI on this commit and verify the Stage 10.2, GST, Stage 11–14, coupon concurrency and build steps; no pass claim until complete.


## Project 1 end-to-end reassessment — 2026-12-18
- User reconfirmed the full India-only Project 1 target and zero-cost/safety constraints. Continue Development branch only; no Main merge, Production deployment, Production DB writes, real payments/refunds or paid services.
- Current Supabase Production project was inspected read-only. Project ref `twzujqtfoikexapkpczn`, ACTIVE_HEALTHY, PostgreSQL 17.12. Production migration ledger still contains only `20261217103707`, `20261218053749`, `20261218053753`; no new migrations were applied. Read-only table inventory reports 8 tables and RLS enabled on each.
- Current Security Advisor still reports four payment tables with RLS enabled but no policies (`payment_attempts`, `payment_checkout_keys`, `payment_intents`, `payment_webhook_events`) and leaked-password protection disabled. Performance Advisor reports an unindexed FK on `payment_intents.order_id` plus five unused indexes. These are read-only findings; no Production setting/schema changed.
- Vercel project `looper-leap-store` is Hobby, Next.js, configured Node `26.x`, SSO protection enabled for preview deployment URLs. The latest inspected READY Preview still points to older commit `00ebf3511fe855563d90fa6338e36587b2b010bf`, not the current Development HEAD. No new deployment was triggered to conserve deployment quota.
- Vercel environment-variable target inspection (values not decrypted) confirms the same `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are configured across Preview/Development/Production. Supabase project ref identifies that shared target as Production. Therefore Preview/Development write-capable E2E is blocked. Do not test checkout, image upload, orders, inventory, payments or webhooks against this configuration. A separate remote non-Production Supabase endpoint cannot be created under the current ₹0/no-paid-project constraint; local Docker is not network-reachable from Vercel Preview.
- Razorpay Test Mode key ID/secret entries exist for Preview/Development, but webhook secret was not found in prior variable-name inspection and Test Mode ownership/mode is not verified. No sandbox E2E was run.
- Current GitHub Actions run #443 is running for commit `df60d220a8fb8ffa2b0771a0a245e943679e1147`; it includes the full-chain test and idempotent Stage 10.2 fixture fix. Check the exact run result before reporting the follow-on suite complete.
- Current release blockers remain: confirm CI #443 full suite; Preview Supabase isolation; authenticated browser flows; Razorpay sandbox webhook secret + isolated backend; tracking anti-enumeration/rate limiting; complete API error sanitization and route audit; full Storage/RLS review; local Supabase Auth/Storage service checks; backup/restore rehearsal; GST seller particulars; carrier integration; current-head Vercel preview/build/runtime verification. Stage 01 and Project 1 are NOT complete.
- No Production DB change, Main merge, Production deployment, real payment/refund, or paid plan purchase was performed.


## Admin API error sanitization — 2026-12-18
- Read-only inspection of the current Development branch found database/provider error messages were returned to clients by the Admin Orders GET/PATCH handlers, Admin Customers GET handler, and Product Images POST/PUT handlers.
- Replaced client-facing raw error details with stable generic messages and added server-side error logging. Product image upload response still reports whether uploaded objects were preserved after an ambiguous failure; no Storage object cleanup or data mutation behavior was changed.
- Development-only commits:
  - `e3166ccfc845f1641ea1edbd901b33dc0469a17d` — Admin Orders error sanitization.
  - `d4a4264dbcd70a2a8283142aa5706d5adaf80924` — Admin Customers error sanitization.
  - `2cbf6eece362424cdddc68dd9d96055295eb066e` — Product Images POST/PUT error sanitization.
- These source edits have not yet been validated by a CI run at the new branch HEAD. Do not mark the security review complete until CI and route-level tests pass.
- Additional confirmed review gaps remain: public order tracking currently has no evident application-level rate limit; Admin Customers lists only page 1 with up to 1000 users; authenticated browser tests, isolated non-Production backend, Razorpay sandbox, Storage/RLS review, backup/restore, GST seller particulars and carrier integration remain outstanding.
- No Production database, Main branch, customer/order/product data, payment transaction, Vercel deployment, or paid service was touched.


## Project 1 Stage 01–15 continuation — 2026-12-18

- Added `docs/project-1-stage-01-15-status.md` as the current evidence matrix. It deliberately marks externally blocked or unverified stages PARTIAL/BLOCKED rather than claiming launch completion.
- Current remote Development branch checkpoint before this progress update: `7a487ae87d34fdc2afe1cbdbe8ef2400d928bfbf` (stage evidence matrix commit); PR #29 remains open/draft/unmerged.
- CI #501 (push) and #502 (pull_request) completed successfully for `56b2a5f426f2361bd5bcab1b829ba02153f42246`. All configured steps passed, including Node tests, migration inventory, full migration chain, Stage 01 tracking/customer PostgreSQL tests, Razorpay reservation concurrency, GST, Stage 11–14 tests, coupon concurrency and Next.js build.
- Subsequent Development-only source changes after that CI checkpoint include Admin Products/GST Invoice/order-create error sanitization and an expanded disposable PostgreSQL `pg_dump`/`pg_restore` round-trip in the full migration-chain script. These require a new CI run at the latest HEAD before they are marked verified.
- Added Stage 01 source migration `20261218230000_stage01_api_protections.sql`: service_role-only atomic tracking rate-limit RPC (10 requests/IP and 5 requests/order ID per 15-minute window, HMAC identities only) and service_role-only customer list RPC (server-side pagination, max 100 rows, search by name/email/mobile, stable sort, verified/pending email filter). The migration is source-only and has NOT been applied to Production.
- Order tracking API now requires a trusted edge `x-real-ip`, fails closed if the rate-limit RPC is unavailable, returns 429 with Retry-After when blocked, and uses a generic not-found response. It does not trust client-supplied X-Forwarded-For as an identity fallback.
- Admin Customers API/UI now support validated page/page_size, max 100, search, sorting, and email verification filtering. Admin authorization remains enforced before the service_role RPC.
- Added Node unit tests and disposable PostgreSQL tests for tracking HMAC/IP identity, 10-per-IP and 5-per-order limits, customer pagination, stable ordering, search/filter, and service_role-only RPC grants.
- Added a disposable PostgreSQL backup/restore round-trip to `scripts/test-full-migration-chain-postgres.sh`. It dumps the isolated migrated database, restores into a second disposable database, and compares schema/fixture row counts. This is not a Production backup, not a Supabase Storage object backup, and latest-HEAD CI evidence is pending.
- Read-only provider recheck: Supabase Production project `twzujqtfoikexapkpczn` remains ACTIVE_HEALTHY; migration ledger remains the same three Production migrations. Security Advisor still reports leaked-password protection disabled and four payment tables with RLS enabled but no policies; performance advisor still reports one unindexed FK and five unused indexes. No Production schema/settings were changed.
- Vercel environment variable names/targets were inspected without decrypting values. `SUPABASE_SERVICE_ROLE_KEY` entries exist for Preview, Development and Production. This confirms Preview/Development writes remain blocked; no secret values were read and no environment variables were modified.
- No Vercel deployment, Main merge, Production DB write/migration, real payment/refund, customer/order/product data change or paid service was performed.
- Remaining hard blockers: latest-HEAD CI for post-`56b2a5f` changes; verified isolated non-Production Supabase for browser E2E; Razorpay Test Mode webhook secret and sandbox E2E; shipping carrier/provider and credentials; seller GST particulars and GST-inclusive price confirmation; external Razorpay refund integration/duplicate refund E2E; actual Supabase Storage object backup/restore; complete route/RLS/Storage review; authenticated mobile/desktop smoke tests.
- Stage 01–15 overall status remains NOT COMPLETE / NOT LAUNCH READY. See `docs/project-1-stage-01-15-status.md` for the per-stage evidence matrix.


## CI verification and remediation continuation — 2026-12-18
- Direct GitHub branch-ref lookup confirms current Development HEAD at this update: `45b17d19882dec98d85dc8249595c4481b71f4b3` (`feature/india-only-storefront-phase1`). PR #29 remains open/draft/unmerged; no Main merge.
- User-supplied commit `79d5874e159735e2393fd7cd6d359f7a201b9830` has two successful Storefront CI runs: push run #452 / ID `50314427663`, and pull_request run #453 / ID `50314435468`. Both jobs passed Node tests, migration inventory, full migration-chain twice, Razorpay reservation, GST, Stage 11–14, coupon concurrency and Next.js build. The full-chain step included the Stage 01 migration and the disposable pg_dump/pg_restore round-trip; that backup/restore fixture passed on this commit.
- Important qualification: runs #452/#453 did not include a separate Stage 01 API-protection PostgreSQL test step. Therefore those runs do not prove the 10/IP and 5/order rate-limit assertions or Admin Customers SQL pagination/search/sort assertions passed. Admin Customers Node parameter parsing tests did run; route authorization was not independently unit-tested at that point.
- The then-current branch HEAD `81c3a067665f0015e2e4406eae7b2fc4a4dc7cdc` had push CI #513 / ID `50316391698` and pull_request CI #514 / ID `50316401159`, both failed at the disposable restore step. Job log root cause: `pg_restore` emitted `SET transaction_timeout = 0`, unsupported by the PostgreSQL 16 CI server. Migration chain itself completed twice before this compatibility failure; subsequent Stage 01/PostgreSQL, Razorpay, GST, Stage 11–14, coupon and build steps were skipped.
- Development-only fix commit `9fbb31164e8188e2e0e1630591c94ab8045f567a`: render the custom archive to SQL, remove only the unsupported `SET transaction_timeout = 0` line, and restore via psql into the second disposable database. Cleanup removes both temporary files and both disposable databases.
- Added testable admin authorization policy in `lib/admin-auth-policy.mjs`; `lib/admin-auth.js` delegates to it. Added `lib/admin-auth.test.mjs` covering malformed/missing bearer tokens, empty allowlist, case-insensitive allowlist match, confirmed email, invalid auth and provider exceptions. Commits: `1855b13f862ada6dea6f59d4a3b5620b2b682edb`, `3de9c531647b8a94861d82c4da608464224d56f0`, `6cf63d587ceba5a5856fd2c9abf102cbefc2adaf`, `45b17d19882dec98d85dc8249595c4481b71f4b3`.
- CI for current HEAD is queued: push run #524 / ID `50317481434`, pull_request run #525 / ID `50317485168`. Do not mark backup/restore or Stage 01 PostgreSQL tests at current HEAD as passed until both workflows complete successfully and their job steps are checked.
- No Production credentials were used for writes. No Production database, Main branch, Vercel deployment, paid service, live payment/refund or customer/order/product data was changed.


## Stage 01 test expansion — 2026-12-18
- On commit `45b17d19882dec98d85dc8249595c4481b71f4b3`, CI push #524 (`50317481434`) and PR #525 (`50317485168`) have completed the full migration-chain step and dedicated Stage 01 PostgreSQL step successfully; the Node unit-test step also passed. At the last inspection, the Next.js build was still in progress, so these runs were not yet fully complete.
- Additional Development-only test improvements after that checkpoint: migration search now also searches `auth.users.raw_user_meta_data.phone`, matching the phone field shown in the Admin Customers list. The Stage 01 SQL test fixture now places the test phone in metadata only, and asserts metadata-phone search, email ascending sort and name descending sort, in addition to existing page totals/page boundaries, name/email search, created_at sort, email verification filters and rate-limit thresholds/grants.
- Commits: `0e8b6614bef550f0e95a45f7ccfdbb28a58b6eb5` (metadata phone search migration), `32b5a55b474dbd6a9fd17c053689c6b422442ef8` (SQL test expansion).
- Current remote Development HEAD at this update: `32b5a55b474dbd6a9fd17c053689c6b422442ef8`. CI push #531 (`50317639155`) and PR #532 (`50317649006`) are in progress for this exact HEAD. Do not claim the added metadata-phone and expanded sort assertions passed until these runs complete.
- No Production database credentials used for writes; no Production DB, Main, deployment, paid service or live transaction touched.


## Exact-head CI completion — 2026-12-18
- Development implementation commit `32b5a55b474dbd6a9fd17c053689c6b422442ef8` completed both CI workflows successfully: push run #531 / ID `50317639155` and pull_request run #532 / ID `50317649006` (both conclusion `success`). All steps passed: Node unit tests (including admin authorization policy), migration inventory, full migration chain applied twice, disposable pg_dump/pg_restore round-trip, Stage 01 PostgreSQL tests (tracking rate limits, customer pagination/search/sorting/filtering and service_role-only grants), Razorpay reservation concurrency, GST, Stage 11–14, coupon concurrency, and Next.js build.
- This confirms the new rate-limit migration and the dedicated Stage 01 PostgreSQL tests passed in disposable GitHub Actions PostgreSQL 16, not Production. The Admin Customers API authorization policy unit tests, SQL search/sort/pagination tests and migration chain passed on this implementation commit.
- Documentation-only follow-up commits moved the branch HEAD to `d7f26302fd5e26bdc34422753bf8192691993787`. CI for that docs-updated HEAD is running: push #534 / ID `50317734955`, pull_request #535 / ID `50317746942`. No source changes were made after the tested implementation commit; nevertheless, mark exact latest HEAD CI as pending until #534/#535 finish.
- Backup/restore evidence is limited to disposable PostgreSQL database schema + fixture row-count round-trip. Supabase Storage objects, Production backups and Production restore remain PENDING.


## Latest documentation checkpoint CI — 2026-12-18
- Documentation-updated HEAD `d7f26302fd5e26bdc34422753bf8192691993787` passed both workflows: push #534 (`50317734955`) and pull_request #535 (`50317746942`), both `success`. All Node tests, migration inventory, full migration chain, disposable backup/restore, Stage 01 SQL suite, payment concurrency, GST, Stage 11–14, coupon concurrency and Next.js build passed.
- Additional Development-only security assertion added after that tested source commit: full migration-chain disposable test now checks RLS is enabled on all four payment tables (`payment_intents`, `payment_checkout_keys`, `payment_attempts`, `payment_webhook_events`), anon/authenticated have no direct SELECT/INSERT/UPDATE/DELETE privileges, and service_role retains expected access. Commit `15a7e97e2c56d434be9f7202b287585e03c9bd13`.
- Current branch HEAD is now `15a7e97e2c56d434be9f7202b287585e03c9bd13`; this latest payment-table grant assertion is PENDING CI. The earlier source commit `32b5a55...` already passed both #531/#532 including expanded metadata-phone search and sort assertions, admin authorization unit tests, backup/restore and build.
- No Production migration or write; these grant assertions run only against the disposable GitHub Actions PostgreSQL service.


## Admin-route and storage checks; rate-limit reset test — 2026-12-18
- Commit `ce9d9554967bf83892fcdcf852de4de54067825d` passed push CI #548 (`50318323683`) and PR CI #549 (`50318333644`), both `success`. Added `lib/admin-route-auth.test.mjs`, which verifies every active Admin API HTTP handler checks the verified Supabase admin allowlist before database access; the legacy endpoint is confirmed retired with HTTP 410. Node tests and all other CI steps passed.
- Commit `9985404391c4a0079ab9291aef26de6abf94b6e1` passed push #550 (`50318557013`) and PR #551 (`50318567322`), both `success`. The full disposable migration test now also asserts the `product-images` bucket is public-read with an 8 MiB limit and only JPEG/PNG/WebP allowed; full chain, Stage 01 tests, payment-table grants, disposable backup/restore, all integration suites and build passed.
- Added a 15-minute tracking-rate-limit window-expiry/reset assertion in commit `070185ccfd0fae5737e4a045517484daee760e5e`. Current Development HEAD at this update: `070185ccfd0fae5737e4a045517484daee760e5e`. Push #552 (`50318830268`) and PR #553 (`50318840430`) are running; the reset assertion is PENDING until those exact-head jobs finish.
- Earlier transient test-only commit `b1dc70b22f9e2a4617a7cb6e91563c3b653c8eec` failed due over-escaped regex in the new static admin-route test. Corrected in `ce9d955...`; #548/#549 passed. No production source/runtime defect was involved.
- No Production DB writes, Main merge, Vercel deployment, paid service or live payment/refund. Latest Vercel branch deployment inspection still shows only older source commit `00ebf351...`; no deployment was created by this work.


## Fifteen-minute rate-limit reset test passed — 2026-12-18
- Implementation commit `070185ccfd0fae5737e4a045517484daee760e5e` passed both CI workflows: push #552 / ID `50318830268` and pull_request #553 / ID `50318840430`, both conclusion `success`.
- All configured CI steps passed: Node tests (including Admin auth policy and all-Admin-route guard test), migration inventory, all migrations applied twice, disposable PostgreSQL pg_dump/pg_restore, Stage 01 SQL tests, Razorpay concurrency, GST, Stage 11–14, coupon concurrency and Next.js build.
- Stage 01 SQL test now verifies IP limit 10, per-order limit 5, 15-minute window reset, service_role-only function grants, RLS enabled, customer pagination, name/email/metadata-phone search, created_at/email/name sorting and verified/pending filters.
- Full-chain test also verifies four payment tables are RLS-enabled and have no direct anon/authenticated SELECT/INSERT/UPDATE/DELETE grants, and checks the public-read product-images bucket has 8 MiB size cap and JPEG/PNG/WebP allowlist. The backup test is only a disposable PostgreSQL schema/fixture restore round-trip, not Supabase Storage object backup or Production restore.
- Latest remote Development HEAD after these progress-doc updates: `28e1b5da07b91ca90a7cd15a66b323803faf2ee7`. Docs-updated HEAD CI push #555 / ID `50319000721` and PR #556 / ID `50319005765` are pending/in progress; implementation commit `070185...` itself is fully green.
- PR #29 remains Open / Draft / Unmerged. No Main merge, Production deployment, Production database write/migration, paid service, real payment/refund or customer/order/product data modification.


## Evidence correction — exact user-supplied commit 79d5874 — 2026-12-18
- Re-fetched `scripts/test-full-migration-chain-postgres.sh` at the exact commit `79d5874e159735e2393fd7cd6d359f7a201b9830`. Correction to an earlier note: this version contained only the prior 14 migrations; it did NOT include `20261218230000_stage01_api_protections.sql`, and it did NOT include the pg_dump/pg_restore round-trip. Therefore CI #452/#453 do not validate the new Stage 01 migration/tests or backup/restore.
- The exact #452 push (`50314427663`) and #453 PR (`50314435468`) still both passed for the code present at `79d5874`, but their scope is limited to the workflow steps shown in those runs.
- Stage 01 migration + dedicated SQL tests + disposable PostgreSQL backup/restore were later validated on commit `070185ccfd0fae5737e4a045517484daee760e5e`; push #552 (`50318830268`) and PR #553 (`50318840430`) both completed successfully. The exact `070185...` scripts include Stage 01 migration, pg_dump/pg_restore and the 15-minute rate-limit reset assertion.


## Stage 13 — LOOPER TEX seller details supplied; verification pending — 2026-12-18
- Owner-supplied details added to Development source configuration: Business Name `LOOPER TEX`; GSTIN `33AUBPA4544Q1ZM`.
- Added `lib/gst-seller-config.mjs`; the Admin GST invoice route now uses this GSTIN as its default when no `GST_SELLER_GSTIN` environment override exists. Business name is retained separately from legal name.
- `GST_SELLER_LEGAL_NAME`, `GST_SELLER_ADDRESS`, `GST_SELLER_STATE_CODE`, `GST_SELLER_PINCODE` remain empty/unset. `GST_PRICE_INCLUDES_TAX` remains `false`. Invoice issuing therefore remains fail-closed (503) until legal identity/address/state/PIN and inclusive-price basis are confirmed. No inferred details were inserted.
- `.env.example` now contains the owner-supplied business display name and GSTIN; all unconfirmed seller fields remain blank. Added `lib/gst-seller-config.test.mjs` to assert those fields stay blank and invoice pricing remains disabled until confirmation.
- GSTIN syntax matches the application's 15-character GSTIN format. Its first two characters are `33`; this is recorded as an observation only, NOT treated as verified seller State Code or used to fill `GST_SELLER_STATE_CODE`.
- Existing Stage 13 PostgreSQL integration tests use a clearly separate synthetic GSTIN fixture and create their own disposable `gst_invoice_test` database. They do not use the owner's GSTIN or Production database. CI will rerun after this change; no local or Production DB writes were performed.
- Pending owner confirmation: GST portal legal name, registered address, State Code, registered PIN code, and whether storefront prices are GST-inclusive. Do not issue statutory invoices before these are confirmed.


## GST-inclusive pricing confirmation — 2026-12-18
- Owner confirmed that storefront prices include GST.
- Development `gstSellerConfig.priceIncludesTax` is `true`; `.env.example` documents `GST_PRICE_INCLUDES_TAX=true`.
- Admin invoice route falls back to the confirmed source config only when the environment variable is absent; an explicit environment value of `false` continues to disable invoice issuance.
- Stage 13 SQL derives taxable value and GST from the GST-inclusive line amount. No Production schema/data changes were made.
- Remaining seller details (GST portal legal name, registered address, State Code and PIN) are still blank; invoice issuance remains blocked. Exact latest-head CI is running (push run 50321073040) and is not yet verified.


## GST registration certificate details applied — 2026-12-18
- Read the uploaded amended Government of India GST REG-06 registration certificate (3 pages; issue date 06/07/2026). Page 1 supplies legal name, trade name, GSTIN, principal-place address, Tamil Nadu and PIN; Annexure B page 3 confirms proprietor identity.
- Development seller configuration now contains legal name `MURUGESAN ANAND BABU`, trade name `LOOPER TEX`, GSTIN `33AUBPA4544Q1ZM`, registered principal-place address `Building No.4/571, Veerapandi Road, Near Tirupur City Police Check Post, Veerapandi Privu, Tiruppur, District Tiruppur, Tamil Nadu - 641605, India`, State Code `33`, PIN `641605`, and GST-inclusive pricing `true`.
- Admin GST invoice API now falls back to all certificate-backed seller particulars from `gstSellerConfig`; `.env.example` contains the same non-secret configuration. The seller config test asserts all values.
- GST particulars are transcribed from the user's uploaded certificate, not independently re-queried from the GST portal. HSN/rate and each order's tax snapshot still need valid order data. Do not issue an invoice until latest CI passes and the isolated invoice flow is verified.
- Source changes are Development-branch only. No Production DB, Main branch, merge or deployment was touched.


## Project 1 continuation — security, concurrency and zero-cost Storage review — 2026-12-18
- Verified the requested historical CI checkpoint: commit `f7ba0b59b56539ca22af7f2b9bec98966d0b6927`, Push #561 / run `50319362119` and PR #562 / run `50319366507`, both SUCCESS. All configured tests, migration chain, PostgreSQL suites and Next.js build passed at that commit.
- Current Development HEAD after this continuation: `6f37e26da1aea4b56273f313b80b24ba956ad66c`. PR #29 remains Open / Draft / Unmerged.
- API authorization source audit: all 10 Admin API route files are covered by the static authorization guard test; the retired legacy admin endpoint returns 410. Customer order history/invoice, coupon validation, cancellation, order placement, payment create/verify and return routes verify bearer tokens with Supabase Auth; newsletter management requires a verified email and explicit consent. Razorpay webhook checks the raw-body HMAC and provider event ID. Order tracking fails closed without a trusted edge IP/secret and uses database-backed IP/order limits.
- Catalogue exposure correction: removed legacy `country_pricing` from the public product column-grant migration. Expanded disposable full-chain CI assertions to require RLS on every public application table, prohibit browser-role product mutations, verify country_pricing is not selectable by anon/authenticated, preserve approved public catalogue columns, and require every public SECURITY DEFINER RPC to deny anon/authenticated EXECUTE while allowing service_role. Commit `3a9604e6eef6970b5f47ee2d7d14ec6bfeecb96b` passed Push run `50324533089` and PR run `50324539972` (both SUCCESS), including full migration chain and Next.js build.
- Added Development CI tests for simultaneous COD final-unit inventory checkout, concurrent cancellation (stock restoration exactly once), concurrent duplicate return requests, and concurrent duplicate refund settlement references. Added static API authorization/webhook/tracking guard tests. The first cancellation test CI exposed a malformed JSON test fixture; corrected it using `jsonb_build_array/jsonb_build_object`. The full-chain stock fixture was also changed to use `jsonb_build_object`. Latest HEAD CI is PENDING; do not claim these new concurrency assertions passed until its exact push and PR runs finish.
- RLS/RPC source inventory: products/orders/returns/coupons, coupon redemptions/newsletter/marketing, payment intents/checkout keys/attempts/webhook events, invoices and order-tracking limits have RLS enabled in the migrations. Sensitive public SECURITY DEFINER RPCs explicitly revoke browser-role EXECUTE and grant service_role. The new full-chain assertion verifies this source-level grant model on disposable PostgreSQL.
- Storage source review: `product-images` is intentionally public-read with an 8 MiB cap and JPEG/PNG/WebP allowlist; uploads/updates use the server-side service_role API. No custom `storage.objects` policies are defined in the repository migrations. Actual local Storage RLS/policy behaviour remains unverified until the local Supabase stack is reconciled and inspected; Production was not accessed.
- Added `docs/storage-backup-restore-zero-cost.md` describing a free local Docker/Supabase CLI object-copy, manifest and restore rehearsal. This is a procedure only, not a completed backup. Actual object bytes, bucket metadata/configuration and Storage RLS policies must be backed up/verified separately. Supabase CLI help must be checked before using version-dependent local flags.
- External blockers: Razorpay Test Mode key ID/secret plus webhook secret (private dashboard configuration); selected India carrier and sandbox/API credentials; verified isolated non-Production Supabase backend. GST seller identity is transcribed from the uploaded amended GST REG-06 certificate; product HSN/GST rates must still be configured and order snapshots validated. No credentials were requested or exposed.
- No Production Supabase access/write, Vercel write test, Main merge, deployment, paid upgrade, live payment/refund or customer/order/product data modification occurred.


## CI evidence — API, concurrency and server-only hardening — 2026-12-18
- Commit `6f37e26da1aea4b56273f313b80b24ba956ad66c`: Push run `50325151368` and PR run `50325162110` both SUCCESS. Confirmed disposable full migration chain, concurrent COD final-size inventory race, Stage 11–14 cancellation/coupon/returns tests including concurrent cancellation and duplicate return/refund reference tests, coupon concurrency, and Next.js build.
- Commit `dc1346977223dca339727afe9d4094e9992ee14d`: Push run `50325280838` and PR run `50325293194` both SUCCESS. Added static tests for customer bearer-session checks, newsletter verified-email/consent, webhook HMAC/event ID, tracking rate limit and duplicate refund-reference 409 response.
- Commit `9b637285184dc1c2bdb9d8f4cba599e6d02486a8`: Push run `50325374069` and PR run `50325382922` both SUCCESS. Service-role Supabase client is now marked `server-only`; its boundary test passed with the Next.js build.
- Commit `6e373bb396b6844a082959eb044b8909e2a998fb`: Push run `50325390531` and PR run `50325405128` both SUCCESS. This includes the duplicate-refund conflict response, API security tests and server-only boundary.
- Latest HEAD `40555d10ec153fbca46d0d107b226290249e869e` adds explicit assertions for the intended product/order/coupon RLS row predicates and confirms no browser-role RLS policies on privileged tables. Push CI run `50325690289` is queued; exact-head CI is PENDING.
- Two early test-harness failures were triaged and corrected before the successful `6f37e26...` run: cancellation fixture JSON quoting and size-stock JSON fixture quoting. Do not treat the failed runs as code-test passes.
- Production remains untouched; no Preview write testing, Main merge, deployment or paid upgrade.


## RLS predicate assertions and external blocker register — 2026-12-18
- Expanded `scripts/test-full-migration-chain-postgres.sh` to assert the intended active-products, customer-owned-orders and active-coupons RLS predicates; it also rejects browser-role policies on privileged payment, invoice, marketing, tracking, return and coupon-redemption tables. The exact commit `40555d10ec153fbca46d0d107b226290249e869e` completed the full migration-chain step successfully in Push `50325690289` and PR `50325699126`; overall workflow/build was still running at the time of this update.
- Added `docs/project-1-external-credentials-checklist.md` to track Razorpay Test Mode, carrier sandbox, isolated Supabase, email sender/SMTP and product HSN/GST data requirements without collecting secrets in chat.
- Added `docs/storage-backup-restore-zero-cost.md` earlier in this continuation; the method is local Docker + Supabase CLI recursive object copy + manifest/hash + restore into a separate local stack. No Storage backup was run and no Production credentials/data were accessed.
- Latest Development HEAD before this documentation update: `4019672b13a392035fa79982471e08d893d73038`. New exact-head CI is pending; no pass claim until its push and PR workflows complete.


## Exact RLS predicate CI result — 2026-12-18
- Commit `40555d10ec153fbca46d0d107b226290249e869e`: Push run `50325690289` and PR run `50325699126` both SUCCESS. The full migration-chain step, including explicit RLS predicate assertions, passed; all configured workflow steps and Next.js build passed.
- Exact follow-on commit `4019672b13a392035fa79982471e08d893d73038` adds the external credential checklist document. Its push run `50325872712` and PR run `50325881471` are still in progress. Progress docs have since been updated; latest docs-only HEAD CI is queued/pending.


## Latest user-requested continuation — Storage, online coupons and GST evidence — 2026-12-18
- Verified requested HEAD `37227d509bbdd64d06ddf240377e4e087d7793c4`: Push #`50326047136` and PR #`50326051023` both SUCCESS.
- GST seller details were cross-checked against the uploaded amended Government Form GST REG-06 certificate issued 06/07/2026: legal name `MURUGESAN ANAND BABU`; trade name `LOOPER TEX`; GSTIN `33AUBPA4544Q1ZM`; principal address Building No.4/571, Veerapandi Road, Near Tirupur City Police Check Post, Veerapandi Privu, Tiruppur, District Tiruppur, Tamil Nadu; PIN `641605`. Certificate states Tamil Nadu; official GSTN material lists State Code 33 as Tamil Nadu. Seller config already contains these values and GST-inclusive pricing remains true by owner confirmation. Live GST portal active-status check via taxpayer search/CAPTCHA was not performed; active status remains PENDING. Product HSN/GST rates remain to be supplied/validated.
- Added Stage 12 online coupon quota reservation migration `20261218240000_stage12_online_coupon_reservations.sql`. It creates RLS-protected service_role-only reservation rows attached to payment intents; reserves total and per-customer capacity under coupon-row lock; releases holds on expired/released payment intents; marks holds redeemed on successful online coupon redemption; and prevents COD redemption from consuming a quota held by pending online checkout.
- Removed the online-payment coupon fail-closed block in `app/api/payments/create-order/route.js`. Checkout obtains a server-side quote for amount calculation, then the database transaction reserves stock and coupon quota together before Razorpay order creation. The quote is only a preview; DB trigger is authoritative and rolls back stock/payment-intent creation if coupon capacity cannot be reserved.
- Expanded disposable full migration-chain PostgreSQL integration tests for online coupon total quota, COD-vs-online quota contention, gateway-create failure release and stock restore, subsequent successful online capture/redeem, rejection after final use, and per-customer pending quota. Static API/security tests cover the route and migration invariants.
- Added local-only Storage backup/restore/policy script `scripts/test-local-storage-backup-restore.sh` and CI shell syntax validation. It requires Supabase CLI v3+, Docker, psql, curl, jq and sha256sum; copies local bucket objects to disk, creates a disposable local restore bucket, compares SHA-256 manifests, checks bucket configuration/Storage RLS, anonymous write denial, public read, MIME allowlist and 8 MiB limit. It exports bucket config, object metadata and Storage policies.
- IMPORTANT execution limitation: this model runtime has no Docker, Supabase CLI or psql. No local Supabase stack was started; no Storage object backup/restore or runtime RLS test has actually run. The script is authored but the execution/restore evidence remains PENDING. Recursive copy recreates object rows and does not preserve all original owner/timestamp/custom metadata; metadata CSV is captured for audit, not replayed.
- External blockers are documented in `docs/project-1-external-credentials-checklist.md`: Razorpay Test Mode Key ID/Secret and webhook secret; Test Mode captured payment for refund sandbox; refund API permission/event setup; chosen India carrier and sandbox credentials; isolated non-Production Supabase endpoint; email sender credentials; per-product HSN/GST rate master. No secret should be pasted into chat or committed.
- Current latest Development HEAD at this progress update: `e68265a1b620ebcdee058a3e4735121c46acfe61`. Exact-head Push/PR CI is PENDING; prior failed CI attempts were caused by migration manifest omission, a static-test assertion, and an ambiguous SQL test SELECT; these were corrected in later commits and must not be counted as passes.
- No Production Supabase access/write, Vercel write test, Main merge, deployment, paid upgrade, real payment/refund, or customer/order/product modification.


## CI completion and local-stack configuration — 2026-12-18
- Commit `b530cd0e02f682f6e126ac212ecc4305b60ba321`: Push `50328530293` and PR `50328538922` both SUCCESS. Full migration chain applied twice; online coupon total quota reservation, COD-vs-online quota protection, gateway-failure release/stock restore, successful capture/redemption and already-used coupon rejection passed; all other configured suites and Next.js build passed.
- Commit `e68265a1b620ebcdee058a3e4735121c46acfe61`: Push `50328711691` and PR `50328724088` both SUCCESS. Added per-customer online pending coupon reservation concurrency coverage; full migration-chain test, Node tests, Stage 01, Razorpay, GST, Stage 11–14, coupon concurrency and Next.js build passed.
- Added `supabase/config.toml` for an isolated local project ID `looper-leap-local`, PostgreSQL 17, no seed data, localhost-only ports and the reviewed product-images bucket policy. This fills the missing local Supabase project config; the config has no hosted project ref or credentials.
- Added local-stack startup instructions: update Development branch, start Docker Desktop, run `supabase start`, verify `supabase status`, then run `bash scripts/test-local-storage-backup-restore.sh`. CLI v3 local-default target is used; no remote flag/link. Official CLI docs require a project config and container runtime and state that local start applies migrations. The CLI recommends at least 7 GB RAM. (References: Supabase CLI start and local development docs.)
- Current Development HEAD at this documentation update: `e32c83857be06bcc1633e43fd885e6c44db39ca4`. Push `50329020546` and PR `50329028833` are in progress; exact-head CI is PENDING.
- Local Storage backup/restore and Storage API runtime RLS tests remain PENDING because this execution runtime has no Docker, Supabase CLI or psql. The script and config are ready, but no object bytes were copied and no SHA-256 restore comparison has been executed.


## Online coupon reservation hardening and exact CI — 2026-12-18
- Commit `40acdbcc77bea60ac7649d9e55e9fcb8206d461f`: Push run `50330307286` SUCCESS and PR run `50330320073` SUCCESS. Confirmed Node tests, Storage script shell syntax, migration manifest, full migration chain twice, Stage 01 PostgreSQL, Razorpay reservation concurrency, GST, Stage 11–14, coupon concurrency and Next.js build.
- Added a fail-closed `online_coupon_reservation_ready()` RPC. Online coupon checkout now refuses to proceed unless the payment-intent reservation, redemption-capacity and coupon-term protection triggers are enabled for normal sessions.
- Added coupon-term immutability while active online reservations exist. Admin changes to code, discount, active window, eligibility and usage limits are blocked while a payment holds the quota; usage_count updates from successful redemption remain allowed. This prevents pending payment discount terms changing between checkout and capture.
- Added disposable PostgreSQL assertions for trigger readiness, coupon term edit rejection while pending, total quota, per-customer quota, COD-vs-online contention, release/stock restore, capture/redeem and used-coupon rejection. Full migration chain and all configured CI steps passed on exact commit above.
- Updated local Storage metadata export to use stable Storage object columns; CLI v3 local-default Storage commands are used with no remote/linked/local target flags. The script and backup folder ignore rule are included in the branch.
- Current Development HEAD before this progress-doc update: `40acdbcc77bea60ac7649d9e55e9fcb8206d461f`. PR #29 remains Open / Draft / Unmerged. This is code/CI verification only; local Storage runtime remains pending.
- Actual Local Docker backup/restore SHA-256 verification and Storage API RLS tests remain PENDING because the execution runtime lacks Docker, Supabase CLI and psql. No Storage objects were copied.
- No Production Supabase access/write, Vercel write test, Main merge, deployment, paid upgrade, live payment/refund, or customer/order/product modification.


## Owner instruction — defer Local Storage backup until after launch — 2026-12-18
- Owner explicitly postponed all Local Storage Backup/Restore and SHA-256 verification until after the website is live. Status for these activities is **POST-LAUNCH PENDING**.
- Do not run any Laptop commands, start Docker/Supabase Local, copy Storage objects, create a restore bucket, calculate hashes, or perform backup/restore rehearsal before launch. This instruction supersedes earlier local execution instructions in this document.
- Continue all other work at ₹0 on the Development branch only: API/security audit; Storage RLS and bucket-policy source review (not backup execution); Razorpay sandbox code/integration; India shipping/tracking; GST invoice; returns/refund; mobile/desktop UI tests where a safe isolated test environment exists; and Stage 01–15 release readiness.
- Storage backup/restore and SHA-256 are the only items designated POST-LAUNCH PENDING. Storage RLS/bucket-policy code review remains a separate pre-launch task and must not be conflated with backup execution.
- External integration evidence remains gated by safe non-Production isolation and private sandbox credentials/provider configuration. Never paste secrets into chat or commit them. Current Preview/Development Supabase environment isolation must be positively verified before any write-capable browser/API E2E.
- Keep India-only Phase 1, INR, ₹0, and all existing Production protections. No Production DB writes/migrations, real payment/refund, customer/order/product/inventory changes, Main merge or Production deployment. Obtain separate explicit owner approval for Main merge and Production deployment at the final release gate.


## API & Security Audit — bounded request bodies — 2026-12-18
- Identified a source-level abuse gap: order tracking only checked the declared Content-Length before calling request.json(), so missing/incorrect length headers did not impose a hard byte limit; the Razorpay webhook read its entire body before HMAC verification.
- Added a streaming bounded JSON reader with declared-length and actual-stream byte checks, strict UTF-8 decoding and JSON parse failure handling. Applied a 2 KiB cap to public order tracking and a 256 KiB cap to Razorpay webhook payloads. Webhook HMAC uses the exact original raw text bytes, not reserialized JSON.
- Added unit coverage for valid JSON, declared/streamed oversized bodies, invalid content length and malformed JSON. Exact commit and Push/PR CI evidence to be appended after the commit is created and checks complete.
- Remaining audit scope: all route-level auth/input/error/rate controls, RPC grants, RLS/storage policy review, concurrency/idempotency, and isolated browser tests. No Production/remote DB, Main merge, deployment, real payment/refund, or Storage backup action.


## API & Security Audit — bounded public request payloads — 2026-12-18
- Commit: `989e961eb6217002df6ca74eb8d885e81dda2f54` — `security: bound tracking and webhook request bodies`.
- Changes: added `lib/request-body.mjs` streaming JSON parser with strict UTF-8, JSON parse handling, declared Content-Length validation and actual streamed-byte cap; order tracking capped at 2 KiB; Razorpay webhook capped at 256 KiB and verifies HMAC over the exact original decoded body text (not reserialized JSON).
- Added `lib/request-body.test.mjs` coverage for valid JSON, declared/streamed oversize, invalid Content-Length and malformed JSON.
- Exact commit Push run `50334988475` and PR run `50334977065` were observed queued/in progress; no PASS claim until both finish.
- Audit inventory: 21 API route files were found. All Admin routes reviewed so far use shared `isAdminRequest` except the legacy `/api/admin/products/orders` route, which returns HTTP 410 and performs no data access. Customer-owned order/invoice/coupon/return routes verify Supabase Auth user identity; webhook verifies raw-body HMAC and event ID; public tracking uses trusted edge IP and DB-backed per-IP/per-order HMAC rate limits.
- RLS/RPC source review: base application tables use RLS, browser-role table grants are revoked and service_role access is explicit; Stage 01 tracking/customer RPCs revoke public/anon/authenticated execute and grant service_role. Coupon, payment reservation, webhook and GST invoice functions also have explicit execute revocations/grants. Storage bucket source config is public-read, 8 MiB and JPEG/PNG/WebP; admin uploads validate MIME signature and size. Storage runtime policies remain unverified by owner instruction.
- Audit remains IN PROGRESS. Further review/fixes and exact-head CI are required; authenticated browser write tests remain blocked until isolated non-Production Supabase is proven. Refund E2E and GST SKU HSN/rate master remain externally blocked. Backup/Restore remains POST-LAUNCH PENDING.


## API & Security Audit — checkout request validation hardening — 2026-12-18
- Commit `064b693f5f5e706d39e586f1714b715b92da5d1b`: bounded COD order creation and Razorpay create-order request bodies to 16 KiB; customer name/address/city/state fields now have explicit maximum lengths; moved expired-payment-intent cleanup until after order JSON parsing succeeds. Added static regression assertions for the limits and ordering.
- Exact-head CI: Push run `50335680209` and PR run `50335690744` are IN PROGRESS; do not mark passed until completed.
- Previous hardening commit `4b7a60292dd2f29f1ad8b679b1dd3c0d1f8c7d49`: Push run `50335503411` SUCCESS. All steps passed, including Node validation tests, disposable full migration chain twice, Stage 01 tracking/customer pagination tests, Razorpay, GST, returns/refunds, coupon concurrency and Next.js production build. PR run `50335515493` had all workflow steps complete successfully when last checked; final run conclusion was still transitioning.
- Earlier intermediate CI failures on commits `989e961eb6217002df6ca74eb8d885e81dda2f54` / `53987c84319269706c602a768a339b859d0b74a8` were test expectation/import/return-shape mismatches, not application or migration failures; corrected in `4b7a6029...`. The final corrected test suite passed on `4b7a6029...`.
- Current audit inventory: 21 API route files. Shared Admin allowlist and authenticated customer route inventory regression tests now run in CI. Legacy Admin products/orders endpoint returns 410 and performs no data access.
- API & Security Audit remains IN PROGRESS. Remaining work includes review of every route's body bounds and field limits, image-upload abuse limits, detailed RLS/Storage policy and RPC privilege assertions, and additional concurrency/idempotency checks. No authenticated browser write tests until a non-Production Supabase environment is positively proven.
- External blockers: Razorpay captured Test Mode payment/refund API permission, product SKU HSN/GST rate master, carrier sandbox, and non-Production Supabase isolation proof. Backup/Restore remains POST-LAUNCH PENDING.


## API & Security Audit — exact-head validation results — 2026-12-18
- Commit `064b693f5f5e706d39e586f1714b715b92da5d1b` — Push run `50335680209` SUCCESS; PR run `50335690744` SUCCESS. Both completed all workflow steps: Node validation tests, Storage script syntax check (syntax only; no backup execution), migration inventory, full migration chain twice on disposable PostgreSQL, Stage 01 tracking/customer pagination DB tests, Razorpay reservation-first DB tests, GST invoice DB tests, Stage 11–14 DB tests, coupon/stock concurrency DB tests, and Next.js production build.
- Commit `4b7a60292dd2f29f1ad8b679b1dd3c0d1f8c7d49` — Push run `50335503411` SUCCESS and PR run `50335515493` SUCCESS; same full workflow passed.
- Current branch documentation commit `86df35c9ad1f35c339d0d1db863b85d9344eca78` has Push run `50335956863` and PR run `50335947262` IN PROGRESS at this update.
- Implemented bounded JSON request parsing for tracking (2 KiB), webhook (256 KiB), COD order creation (16 KiB), and Razorpay create-order (16 KiB). COD and online-payment address fields now have explicit name/address/city/state length bounds; order cleanup RPC is invoked only after JSON body parsing succeeds.
- Automated route inventory asserts every Admin API route either calls the shared verified Admin allowlist or is explicitly retired, and every non-public customer API route checks Supabase Auth. The legacy Admin products/orders route is HTTP 410 with no data access.
- Exact-head database CI proves disposable PostgreSQL migration, RLS/RPC, tracking rate limit, admin customer pagination, payment reservation, GST invoice, returns/refund evidence, coupon quota and inventory concurrency suites. These tests do not touch Production.
- API & Security Audit remains IN PROGRESS; remaining source-review work includes image-upload multipart abuse bounds and gallery update race handling, per-route field bounds for remaining JSON endpoints, and a final RPC/RLS/Storage privilege inventory. Authenticated browser write testing remains blocked until isolated non-Production Supabase is proven.
- Refund E2E remains blocked by captured Test Mode payment/refund API permission; GST Product Master remains blocked by per-SKU HSN/rate confirmation; Storage runtime policy tests and all backup/restore/SHA-256 work remain deferred / POST-LAUNCH PENDING as instructed.


## API & Security Audit — Admin image upload hardening — 2026-12-18
- Commit `7c198254d83291bc72ebb201ec864d87d497b17e` adds a declared multipart Content-Length ceiling of 64 MiB plus bounded multipart overhead before parsing, and converts malformed multipart parsing to HTTP 400. This is a declared-length guard; chunked/no-length request streaming still relies on the hosting platform's request-size ceiling and is not claimed as a complete streaming parser.
- Commit `39feddcf8bff8c3a6904746eae5b16db80a76af1` corrects the Content-Length digit validator. Exact-head Push run `50336250444` and PR run `50336259401` are IN PROGRESS.
- Existing per-file checks remain: up to 8 files, each 8 MiB maximum, JPEG/PNG/WebP MIME and file-signature validation; route is Admin allowlist protected.
- Remaining source-level review: concurrent gallery updates can race when multiple Admin edits read the same current gallery; implement/verify atomic append or compare-and-swap before declaring image upload fully audited. Review chunked upload behavior against the hosting platform's documented limit. API audit is still IN PROGRESS.


## API & Security Audit — gallery concurrency fix — 2026-12-18
- Commit `b062850fe785084dfcecd6fbda164c8138130a16` adds migration `20261218250000_stage01_product_gallery_cas.sql` with service_role-only `update_product_image_gallery` RPC. It row-locks the product, compares expected old image_url/image_urls and rejects stale writes with a conflict rather than silently overwriting another Admin's gallery edit.
- Both Admin image upload POST and gallery reorder PUT now use the compare-and-swap RPC. Conflict returns HTTP 409; newly uploaded objects are preserved for later reconciliation rather than deleted on an ambiguous outcome.
- Added disposable full-migration-chain PostgreSQL coverage for first update, stale-write rejection, preserving the winner's image, valid follow-up update, and service_role-only RPC permissions. Added migration manifest ordering and static API security regression test.
- Exact commit Push run `50336729477` and PR run `50336720419` are IN PROGRESS. Do not mark the CAS change passed until both complete successfully.
- Commit `39feddcf8bff8c3a6904746eae5b16db80a76af1`: Push `50336250444` SUCCESS and PR `50336259401` SUCCESS. It includes bounded request bodies and the Admin image upload declared Content-Length ceiling.
- Audit remains IN PROGRESS. Chunked/no-length multipart request size remains dependent on hosting platform limits; this is documented, not represented as a streaming cap. Continue final per-route input bounds and SQL privilege/RLS matrix.


## Staging verification update — 2026-12-19
- Development branch checkpoint confirmed by PR #29: `7900efe14efb252bd78d6eff4725c8d3d93c5c6e`; PR remains draft/open/unmerged.
- GitHub Actions run #810 for this commit completed successfully.
- Vercel Preview deployment `dpl_3xvei9Q5iEQvHJQEcB1qGPuduNcC` is READY and built from the same Development commit. This is Preview only, not Production.
- The six unauthenticated page paths `/`, `/shop`, `/cart`, `/checkout`, `/account`, and `/admin` returned HTTP 200 from the Preview fetch. This is route availability only; it does not prove authenticated workflows or payment/order writes.
- Preview branch-specific `NEXT_PUBLIC_SUPABASE_URL` points to the isolated staging project `rkdtxjsqaeztujjhtjvc`; branch-specific public anon key is configured. The branch-specific service-role entry is intentionally empty/disabled. Razorpay Test Key ID, Secret and Webhook Secret are also empty. Therefore payment, admin, order, inventory, image upload and webhook write tests remain blocked until credentials are configured privately and verified against staging.
- Applied the reviewed `public_storefront_products_view` migration to Staging only. Staging migration ledger now records 18 migrations, including version `20261219065117`. Read-only metadata confirms the view exists. The view has SELECT grants only for anon/authenticated; the view is updatable by PostgreSQL semantics but has no write grants.
- Staging Security Advisor reports 10 RLS-enabled tables without policies. Read-only ACL inspection confirms anon/authenticated have no SELECT/INSERT/UPDATE privileges on these tables. This is an intentional server-only access boundary, not a reason to add permissive policies. Do not weaken RLS or grant direct client access.
- Staging Health Advisor returned no findings. Performance Advisor reports three unindexed foreign keys and unused indexes; review separately, without removing indexes based only on low-traffic staging observations.
- Production database was not modified. No Main merge or Production deployment was performed.
- Release remains blocked on private staging service-role credential, Razorpay test credentials/webhook secret, authenticated E2E tests, backup/restore proof, carrier integration confirmation, GST seller-detail verification and explicit Production launch approval.
