# LOOPER LEAP Project 1 — Stage 01–15 Evidence Matrix

Last reviewed: 2026-12-18 (remote Development branch)

## Governing release boundaries

- India-only Phase 1; INR, Indian addresses and six-digit PIN codes. UAE/Saudi storefront and checkout remain excluded.
- Work only on `feature/india-only-storefront-phase1`.
- No Main merge, Production deployment, Production database write/migration, real payment/refund, or paid service is authorized.
- Vercel Preview/Development Supabase environment entries include `SUPABASE_SERVICE_ROLE_KEY`; the remote Preview/Development write path is therefore blocked until a separate non-Production database is configured and verified.
- Do not run write-capable browser E2E against current Preview/Development.
- Source migrations are not applied to Production.

## Current verified checkpoint

- Branch HEAD at the time of this review: `309af87285411cac9810e76459bec1af52acda6b`.
- PR #29 remains Open / Draft / Unmerged.
- CI #501 (push) and #502 (pull_request) passed for earlier commit `56b2a5f426f2361bd5bcab1b829ba02153f42246`. All configured steps passed, including Node tests, migration inventory, full migration chain, Stage 01 API protection SQL tests, Razorpay reservation concurrency, GST, Stage 11–14 PostgreSQL tests, coupon concurrency, and Next.js build.
- Later changes after `56b2a5f...` include generic error-response sanitization and a pg_dump/pg_restore round-trip test. They still require CI at the latest HEAD before being marked verified.
- Earlier CI #445/#446 passed for `c5dee282...`; those are historical and not the latest HEAD.
- The Stage 01 migration `20261218230000_stage01_api_protections.sql` is source-only. It has not been applied to Production.


## Latest continuation checkpoint — 2026-12-18

- Requested HEAD `37227d509bbdd64d06ddf240377e4e087d7793c4`: Push `50326047136` and PR `50326051023` both SUCCESS.
- Online coupon quota implementation commit `e68265a1b620ebcdee058a3e4735121c46acfe61`: Push `50328711691` and PR `50328724088` both SUCCESS, including per-customer pending reservation tests.
- Local Supabase config commit `e32c83857be06bcc1633e43fd885e6c44db39ca4`: Push `50329020546` and PR `50329028833` both SUCCESS, including config/static tests and build.
- Current Development HEAD at this status update: `ba0b5bce54db64343a46736e8c35b779a126a131`. Its latest Push/PR CI is pending.
- Local Storage runtime has not run because this execution runtime lacks Docker, Supabase CLI and psql. Do not mark Storage backup/restore or Storage API RLS tests complete.
- GST seller particulars are confirmed from the uploaded amended Government REG-06 certificate; current live GST Portal status and per-product HSN/GST rate data remain pending.

## Stage status

| Stage | Scope | Status | Evidence / remaining blocker |
|---|---|---|---|
| 01 | Repository & Security Audit | PARTIAL | Branch/PR/CI and provider settings inspected; raw API error leakage fixed in Admin Orders, Customers, Product Images, Products, GST Invoices and order-create catch paths. Added atomic tracking limits (10/IP and 5/order per 15 minutes, HMAC keys, edge x-real-ip only) and service_role-only customer pagination RPC. New Node and disposable-Postgres tests exist. Full API/RLS/Storage review and Production Auth security setting remediation remain. |
| 02 | Catalogue & Admin | PARTIAL | India-only categories/pricing, product validation, product image validation and archive-not-delete behavior exist. New Admin Customers pagination/search/email-verification filter and sorting are implemented. Authenticated browser verification remains blocked by database isolation. |
| 03 | Shopping Experience | PARTIAL | Catalogue, product, cart, wishlist and checkout source exist; India-only INR path is covered by automated tests. Authenticated browser checkout/cart validation remains outstanding. |
| 04 | Orders & Inventory | PARTIAL | Server-side validation, size-wise inventory and atomic order/stock RPC tests exist. Live authenticated browser flow and real order lifecycle acceptance are not verified. |
| 05 | Payments | PARTIAL | Online coupons are enabled through payment-intent quota reservations; total-use and per-customer concurrency, COD-vs-online contention, release/restore and capture/redeem pass in disposable PostgreSQL CI at `e68265a...`. Razorpay provider sandbox E2E still needs Test Mode credentials/webhook secret and isolated backend. |
| 06 | International Sales Exclusion | IN-SCOPE COMPLETE | Phase 1 India-only scope is documented; AE/SA storefront, currency and checkout paths are excluded while historical country_pricing data is preserved. Verify current-head static checks in the pending CI run. |
| 07 | Shipping | PARTIAL | India PIN validation, tracking reference validation and order status transitions exist. No carrier provider was selected/configured; shipment booking and live tracking API are not integrated. |
| 08 | Marketing & Retention | PARTIAL | Coupon quota reservations cover online and COD concurrency; newsletter consent and marketing event source/tests exist. Email sender/SMTP and external campaign delivery remain unconfigured. |
| 09 | Analytics, Security & Performance | PARTIAL | Security hardening and error sanitization are in progress. Complete route-by-route review, rate-limit abuse testing on a running app, advisor remediation, accessibility/performance/SEO/browser audit remain. |
| 10 | Razorpay Sandbox | BLOCKED / PARTIAL | Automated PostgreSQL reservation and webhook idempotency fixtures passed in CI #501/#502. No real Razorpay sandbox transaction was run. Need verified Test Mode credentials, webhook secret and isolated backend. |
| 11 | Shipping & Tracking | PARTIAL | Tracking API now has DB-backed atomic IP/order limits in source migration; tests cover thresholds and service_role grants. No carrier credentials/provider; route E2E awaits isolated backend. |
| 12 | Backup & Recovery | PARTIAL | Disposable PostgreSQL pg_dump/pg_restore round-trip passes CI. Local Supabase config and Storage backup/restore + SHA-256 + Storage policy test script are prepared. Actual Local Docker execution/object restore/RLS API test is PENDING; no Production backup was run. |
| 13 | GST Invoice | PARTIAL | Uploaded amended Government GST REG-06 certificate (06/07/2026) confirms GSTIN, legal name, trade name, principal address, Tamil Nadu/State Code 33 and PIN 641605; GST-inclusive pricing is owner-confirmed. Live GST Portal active-status check, per-product HSN/GST rates and isolated statutory invoice UI E2E remain pending. |
| 14 | Returns & Refunds | PARTIAL | Return/cancellation/refund-settlement PostgreSQL tests passed in earlier CI. Current admin workflow records settlement evidence; it does not prove an external Razorpay refund was executed. Sandbox refund API integration and duplicate-refund E2E remain outstanding. |
| 15 | Final Readiness Audit | NOT COMPLETE | Requires exact latest-HEAD CI, Local Docker Storage backup/restore and runtime RLS checks, isolated authenticated browser tests, Razorpay sandbox, carrier integration, external refund API verification, GST live status/HSN master, rollback rehearsal and release approval. No deployment readiness is claimed. |

## Development-only changes in this continuation

- `e3166ccfc845f1641ea1edbd901b33dc0469a17d` — Admin Orders raw error sanitization.
- `d4a4264dbcd70a2a8283142aa5706d5adaf80924` — Admin Customers raw error sanitization.
- `2cbf6eece362424cdddc68dd9d96055295eb066e` — Product Images raw error sanitization.
- `45112e6835bbd9eaba2f673d9ded273fb8d567c0` — Order tracking API rate limiting integration.
- `3df524c64c3d2fbcd20cc31809a53cc38f35d7c2` — Server-side Admin Customers pagination API.
- `f6f481e337f3eb1d6349f5cb57c8fdae6666fc4d` — Stage 01 API protections migration.
- `a4c4bf4ecaafd7c12be3e78022659431ed153a09` — Admin customer pagination/search/filter/sort UI.
- `77fdb4363e5f17674ea69bff07c351b1918343bf` — Admin Products error sanitization.
- `a924bd01458e5b5382495a7112cbd1a4a08318f7` — GST Invoice error sanitization.
- `d97bf07c164c2deb0a9af954428e74b42b16aa3e` — Order creation exception sanitization.
- `309af87285411cac9810e76459bec1af52acda6b` — Disposable PostgreSQL backup/restore round-trip test added.

## Production and provider findings (read-only)

- Supabase Production project `twzujqtfoikexapkpczn` is ACTIVE_HEALTHY, PostgreSQL 17.12.
- Production migration ledger remains `20261217103707`, `20261218053749`, `20261218053753`; the new Stage 01 migration is not applied.
- Security Advisor reports leaked-password protection disabled and four payment tables with RLS enabled but no policies. These payment tables are intended to be service_role-only; confirm effective grants/policies before any future schema changes. No Production security setting or schema was changed.
- Performance Advisor reports an unindexed FK on `payment_intents.order_id` and five unused indexes; no Production index changes were made.
- Vercel environment-variable listing (decrypted=false) shows Supabase service-role environment entries targeting Preview, Development and Production. Secret values were not read. This remains a hard isolation blocker.
- Vercel project is Hobby; no deployment was triggered in this continuation. Existing READY deployment is based on an older commit, not this Development HEAD.

## User inputs needed before external-service completion

1. Razorpay merchant Test Mode webhook secret and confirmation that the configured key pair is Test Mode.
2. Shipping carrier/provider selection and test credentials/API documentation.
3. Seller GSTIN (provided), legal name, registered address, GST state code and PIN code. Owner has confirmed catalogue prices include GST.
4. A verified non-Production Supabase endpoint is required for remote Preview/Development write tests. Do not reuse the Production project.

## Completion rule

A stage may be marked COMPLETE only after its code, isolated tests, CI and required external/browser evidence all pass. A source file, SQL migration, CI fixture or READY old Preview is not proof of live integration. Production merge and deployment remain separately approval-gated.


## CI recheck and Development-only fixes — 2026-12-18
- Confirmed remote Development branch HEAD at the latest doc update: `45b17d19882dec98d85dc8249595c4481b71f4b3`. PR #29 remains open, draft and unmerged.
- User-supplied commit `79d5874e159735e2393fd7cd6d359f7a201b9830`: CI push #452 (`50314427663`) and PR #453 (`50314435468`) both passed. Full migration-chain step (including Stage 01 migration) and disposable PostgreSQL backup/restore round-trip passed. However these workflow versions did not run the dedicated `test-stage01-api-protections-postgres.sh` step; Stage 01 rate-limit and SQL pagination assertions are not proven by those runs.
- Branch HEAD `81c3a067...`: CI push #513 (`50316391698`) and PR #514 (`50316401159`) failed during restore because PG client output contained `SET transaction_timeout = 0`, unsupported by PostgreSQL 16. Full migration chain had applied twice; the backup restore failed; all later steps were skipped.
- Fixed the disposable restore script in commit `9fbb31164e8188e2e0e1630591c94ab8045f567a`: convert the custom archive to SQL, strip the PG17+ transaction_timeout session setting, restore using psql, and clean up temporary SQL/archive and disposable DBs.
- Added unit-testable admin allowlist authorization policy and tests for bearer-token validation, empty allowlist, confirmed email, case-insensitive matching, invalid tokens and provider errors. Commits: `1855b13f862ada6dea6f59d4a3b5620b2b682edb`, `3de9c531647b8a94861d82c4da608464224d56f0`, `6cf63d587ceba5a5856fd2c9abf102cbefc2adaf`, `45b17d19882dec98d85dc8249595c4481b71f4b3`.
- Current-head CI #524 push (`50317481434`) and #525 pull_request (`50317485168`) are queued at this update. Stage 01 SQL tests, backup/restore and build remain PENDING for current HEAD until those runs finish and job steps are inspected.
- No Production DB writes/credentials, Main merge, deployment, paid service, live payment/refund, or customer/order/product data change.


## Stage 01 expanded tests — current evidence
- CI push #524 (`50317481434`) and PR #525 (`50317485168`) on commit `45b17d19882dec98d85dc8249595c4481b71f4b3`: full migration chain (including Stage 01 migration), disposable PostgreSQL backup/restore, dedicated Stage 01 SQL tests and Node tests all passed. At last check, Next.js build was still running; overall run conclusion not yet final.
- Follow-on Development commits `0e8b6614bef550f0e95a45f7ccfdbb28a58b6eb5` and `32b5a55b474dbd6a9fd17c053689c6b422442ef8` add customer search against `raw_user_meta_data.phone` and expand SQL tests to cover metadata-phone search, email ascending sort and name descending sort, alongside pagination/search/filter/rate-limit assertions.
- Current branch HEAD: `32b5a55b474dbd6a9fd17c053689c6b422442ef8`; CI #531 push (`50317639155`) and #532 pull_request (`50317649006`) are running. Expanded assertions are PENDING until these exact-head runs complete.
- The Stage 01 SQL migration remains source-only; no Production migration has been applied. No Production DB writes, Main merge, deployment, paid service, or live payment/refund.


## CI completion evidence — implementation commit
- Commit `32b5a55b474dbd6a9fd17c053689c6b422442ef8` passed both GitHub Actions workflows: push #531 (`50317639155`) and pull_request #532 (`50317649006`), both `success`.
- Passed steps in both runs: Node tests (including new Admin authorization tests), migration inventory, all migrations twice, disposable PostgreSQL pg_dump/pg_restore round-trip, Stage 01 tracking-rate-limit and customer pagination PostgreSQL assertions, Razorpay reservation tests, GST, Stage 11–14, coupon concurrency and Next.js build.
- The Stage 01 PostgreSQL suite verifies 10/IP and 5/order rate limits, service_role-only grants, RLS enabled, customer page boundaries/total, name/email/metadata-phone search, created_at/email/name sorting, and verified/pending filters. API authorization unit tests cover bearer-token shape, empty allowlist, confirmed email allowlist matching, invalid auth and provider errors.
- Latest branch HEAD after documentation-only updates: `d7f26302fd5e26bdc34422753bf8192691993787`. CI push #534 (`50317734955`) and pull_request #535 (`50317746942`) are running for this exact documentation-updated HEAD; pending final conclusion. No source-code changes followed the tested implementation commit.
- Backup evidence remains a disposable PostgreSQL schema/fixture restore test only. Supabase Storage object backup, Production backup and Production restore rehearsal are still PENDING.


## Payment-table RLS/grant audit expansion — 2026-12-18
- Docs checkpoint `d7f26302fd5e26bdc34422753bf8192691993787` passed push #534 (`50317734955`) and PR #535 (`50317746942`), both `success`, including Stage 01 migration/tests, disposable pg_dump/pg_restore, other integration suites and Next.js build.
- Added a further disposable full-chain assertion in commit `15a7e97e2c56d434be9f7202b287585e03c9bd13`: all four payment tables must have RLS enabled, anon/authenticated must have no direct SELECT/INSERT/UPDATE/DELETE privileges, and service_role must retain expected access. This is a CI-only test; it does not change Production.
- Latest HEAD `15a7e97e...` has this new grant assertion PENDING CI. Earlier implementation commit `32b5a55...` passed both #531/#532, including the Stage 01 expanded SQL tests and admin authorization unit tests.


## Additional Stage 01 safeguards — 2026-12-18
- `ce9d9554967bf83892fcdcf852de4de54067825d`: push #548 (`50318323683`) and PR #549 (`50318333644`) passed. New static Node test checks all 10 Admin API route files: each active handler enforces `isAdminRequest` before database access; retired legacy route returns 410.
- `9985404391c4a0079ab9291aef26de6abf94b6e1`: push #550 (`50318557013`) and PR #551 (`50318567322`) passed. Disposable full-chain test also verifies product-images bucket public-read configuration, 8 MiB size cap and JPEG/PNG/WebP MIME allowlist. Migration chain, Stage 01 SQL tests, payment table grants, PostgreSQL backup/restore, integration suites and Next build passed.
- `070185ccfd0fae5737e4a045517484daee760e5e`: added explicit 15-minute rate-limit window expiry/reset test. Current HEAD at this update; CI #552 push (`50318830268`) and #553 PR (`50318840430`) are in progress. This new reset assertion remains PENDING until CI completes.
- A temporary earlier test commit failed from an over-escaped regex; corrected in `ce9d955...`, with both #548/#549 passing.
- No Production database writes/migrations, Main merge, deployment, paid service or live transaction. The latest branch deployment remains an older Preview commit, not this branch HEAD.


## Final Stage 01 automated test checkpoint — 2026-12-18
- Commit `070185ccfd0fae5737e4a045517484daee760e5e` passed push #552 (`50318830268`) and PR #553 (`50318840430`), both `success`, including Next.js build.
- Dedicated Stage 01 PostgreSQL tests passed for 10/IP, 5/order, 15-minute window reset, service_role-only grants, RLS, customer pagination, name/email/metadata-phone search, sorting and email verification filters. Node tests passed for admin authorization and all active Admin API handlers checking authorization before DB access.
- Full disposable migration chain applied twice; disposable pg_dump/pg_restore round-trip passed; payment-table RLS/direct-grant assertions passed; product-images bucket public-read, 8 MiB size and MIME allowlist assertions passed.
- Important backup limitation: this is disposable PostgreSQL only. Actual Supabase Storage object backup and Production backup/restore rehearsal remain PENDING.
- Latest branch HEAD after documentation updates: `28e1b5da07b91ca90a7cd15a66b323803faf2ee7`; CI #555 push (`50319000721`) and #556 PR (`50319005765`) are pending/in progress for docs-updated HEAD. PR #29 stays open/draft/unmerged.
- No Production DB writes/migrations, Main merge, deployment, paid service or live payment/refund.


## Evidence correction for commit 79d5874 — important
- Exact-file recheck at `79d5874e159735e2393fd7cd6d359f7a201b9830` shows its full-chain script listed only the earlier 14 migrations. It did NOT contain the Stage 01 API protections migration and did NOT contain pg_dump/pg_restore. This corrects an earlier overstatement in this document. CI #452/#453 passed, but cannot be used as evidence for Stage 01 or backup/restore.
- The later implementation commit `070185ccfd0fae5737e4a045517484daee760e5e` contains the Stage 01 migration, dedicated Stage 01 PostgreSQL test, 15-minute window reset assertion and disposable pg_dump/pg_restore round-trip. Both CI #552 (`50318830268`) and #553 (`50318840430`) passed all steps including build.


## Stage 13 seller configuration update — 2026-12-18
- Added only the user-provided Business Name `LOOPER TEX` and GSTIN `33AUBPA4544Q1ZM` to Development source config (`lib/gst-seller-config.mjs`) and `.env.example`. The Admin GST invoice API uses the supplied GSTIN as its default; it does not map the business display name into the legal-name field.
- Legal Name, registered address, seller State Code and PIN code remain blank/unset. Owner has confirmed GST-inclusive pricing; Development config is now enabled. The invoice API stays fail-closed until legal name, registered address, State Code and PIN are verified and configured.
- GSTIN's leading `33` is noted but not accepted as independent State Code verification. No unconfirmed value was inferred.
- Added `lib/gst-seller-config.test.mjs` to ensure unconfirmed values remain blank. Stage 13 SQL tests continue to use a synthetic test-only GSTIN and create disposable `gst_invoice_test`; no owner GSTIN or Production database is used by tests.
- PENDING: verify GST portal legal name, registered address, State Code and registered PIN, GST-inclusive pricing is confirmed; verify the remaining seller particulars. No statutory invoice should be issued before this.


## GST-inclusive pricing confirmation — 2026-12-18
- Owner explicitly confirmed that catalogue/storefront prices include GST.
- Development source config sets `priceIncludesTax: true`; `.env.example` sets `GST_PRICE_INCLUDES_TAX=true`.
- Admin invoice route uses the confirmed config default only when the environment variable is absent; an explicit `false` override still blocks invoice issuance.
- Stage 13 SQL already backs GST out of GST-inclusive line totals to calculate taxable value and CGST/SGST or IGST.
- Seller legal name, registered address, State Code and PIN remain unconfirmed. Stage 13 remains PARTIAL and invoice issuance remains fail-closed. Latest-head push CI run 50321073040 is in progress; no pass claim yet.


## GST registration certificate details applied — 2026-12-18
- Transcribed the uploaded amended GST REG-06 certificate: legal name `MURUGESAN ANAND BABU`; trade name `LOOPER TEX`; GSTIN `33AUBPA4544Q1ZM`; principal place `Building No.4/571, Veerapandi Road, Near Tirupur City Police Check Post, Veerapandi Privu, Tiruppur, District Tiruppur, Tamil Nadu - 641605`; State Code `33`; PIN `641605`. Certificate page 3 confirms proprietor name.
- Development seller config, seller config unit test, `.env.example`, and Admin GST invoice API defaults updated with these values. GST-inclusive price flag remains true.
- Values are taken from the uploaded certificate, not independently verified against a live GST portal. Stage 13 remains PARTIAL until exact latest-head CI and isolated invoice UI verification pass; HSN/GST rate order snapshots must also be valid.
- No Production database changes, Main merge or Vercel deployment.


## Project 1 continuation — audit and concurrency work — 2026-12-18
- Historical requested checkpoint `f7ba0b59b56539ca22af7f2b9bec98966d0b6927`: Push #561 run `50319362119` SUCCESS; PR #562 run `50319366507` SUCCESS. Both included Node tests, migration checks, full migration chain, Stage 01 SQL, Razorpay, GST, Stage 11–14, coupon concurrency and Next.js build.
- Current Development HEAD: `6f37e26da1aea4b56273f313b80b24ba956ad66c`; PR #29 Open / Draft / Unmerged.
- API authorization audit found all 10 Admin route files have the verified admin guard or are the retired 410 route. Customer order/invoice/coupon/cancel/order/payment/returns handlers verify bearer sessions; newsletter requires verified email and consent; webhook validates raw HMAC and event ID; order tracking requires trusted edge identity and DB rate limits.
- Removed `country_pricing` from public catalogue column grants. Disposable full-chain CI now asserts RLS on every public application table, no browser product mutations, no public `country_pricing` SELECT, expected safe product column reads, and service_role-only EXECUTE for all public SECURITY DEFINER RPCs. Commit `3a9604e6eef6970b5f47ee2d7d14ec6bfeecb96b` Push #50324533089 and PR #50324539972 both SUCCESS.
- Added race tests for COD final-size stock, concurrent order cancellation/one-time stock restoration, duplicate return requests and duplicate refund references; added static API security tests. Initial cancellation test exposed a malformed JSON fixture; the fixture and full-chain stock JSON fixture have been corrected. Exact latest-head CI remains PENDING.
- Source RLS inventory covers public application tables and the privileged RPC grants above. Product-images bucket is public-read (intentional) and server-side upload uses service_role. Repository migrations define no custom `storage.objects` policies; actual local Storage RLS behaviour is not yet runtime-verified.
- Added zero-cost local Storage backup/restore procedure at `docs/storage-backup-restore-zero-cost.md`. This is not a completed backup; it separates object bytes, bucket metadata/config, Storage RLS policies and database references. Local Supabase config/checkout mismatch must be resolved before local stack test. No Production project was accessed.
- Pending external configuration: Razorpay Test Mode key pair and webhook secret; chosen India shipping carrier and test credentials; isolated non-Production Supabase endpoint. GST certificate details are populated; product HSN/GST-rate data and statutory invoice isolated test remain. Do not mark these complete.
- No Production Supabase access/write, Vercel write test, Main merge, deployment, paid upgrade or live transaction.


## Further CI evidence and exact-head RLS policy assertions — 2026-12-18
- `6f37e26da1aea4b56273f313b80b24ba956ad66c`: Push `50325151368` and PR `50325162110` SUCCESS; COD final-stock race, cancellation exactly-once restoration, return duplicate race, refund-reference duplicate race, coupon concurrency and build passed.
- `dc1346977223dca339727afe9d4094e9992ee14d`: Push `50325280838` and PR `50325293194` SUCCESS; static API authorization, verified newsletter consent, webhook HMAC/event ID, tracking rate-limit and refund-reference 409 checks passed.
- `9b637285184dc1c2bdb9d8f4cba599e6d02486a8`: Push `50325374069` and PR `50325382922` SUCCESS; service-role Supabase client server-only boundary test and Next.js build passed.
- `6e373bb396b6844a082959eb044b8909e2a998fb`: Push `50325390531` and PR `50325405128` SUCCESS.
- Latest HEAD `40555d10ec153fbca46d0d107b226290249e869e` adds assertions that active-product, customer-owned-order and active-coupon RLS predicates remain present and that privileged tables do not acquire anon/authenticated policies. Push run `50325690289` is queued; this exact-head assertion is pending.
- Initial CI harness failures for malformed JSON fixtures were fixed and subsequent exact commits passed; failed attempts are not counted as passing evidence.
- No Production Supabase access/write, Vercel write test, Main merge, deployment, or paid upgrade.


## RLS predicate and external dependency documentation — 2026-12-18
- Added full-chain SQL assertions for product active-row policy, customer order ownership policy, active coupon policy, and absence of browser-role RLS policies on privileged tables. Commit `40555d10ec153fbca46d0d107b226290249e869e` passed the full migration-chain step in Push `50325690289` and PR `50325699126`; overall CI/build remained in progress at documentation time.
- Added `docs/project-1-external-credentials-checklist.md` covering Razorpay Test Mode, India carrier sandbox, isolated Supabase backend, email delivery configuration and per-product HSN/GST data.
- Zero-cost local Storage backup/restore procedure remains documented but not executed; actual Storage RLS runtime verification is pending local stack reconciliation. Production has not been accessed.
- Latest Development HEAD before this docs update: `4019672b13a392035fa79982471e08d893d73038`; docs commit and exact-head CI must still be verified.


## RLS predicate CI verification — 2026-12-18
- `40555d10ec153fbca46d0d107b226290249e869e`: Push `50325690289` and PR `50325699126` both SUCCESS, including full migration chain, explicit product/order/coupon RLS predicate assertions, privileged-table browser-policy denial, and build.
- Follow-on credential checklist commit `4019672b13a392035fa79982471e08d893d73038` push `50325872712` / PR `50325881471` remain in progress; latest docs-only commit needs its own CI verification.


## Stage 10 / 12 / 13 / Storage continuation — 2026-12-18
- Historical HEAD `37227d509bbdd64d06ddf240377e4e087d7793c4`: Push #`50326047136` and PR #`50326051023` both SUCCESS.
- GST REG-06 certificate (amended, issued 06/07/2026) confirms legal name `MURUGESAN ANAND BABU`, trade name `LOOPER TEX`, GSTIN `33AUBPA4544Q1ZM`, principal address Building No.4/571, Veerapandi Road, Near Tirupur City Police Check Post, Veerapandi Privu, Tiruppur, Tamil Nadu, PIN `641605`. Official GSTN material identifies State Code 33 as Tamil Nadu. These details are populated in Development GST config; GST-inclusive price setting is true by owner confirmation. Live portal active status remains PENDING because taxpayer search/CAPTCHA was not executed. Product HSN/rate master remains PENDING.
- Added online coupon reservations table and triggers in migration `20261218240000_stage12_online_coupon_reservations.sql`: total and per-customer quota holds are created transactionally with payment intent insertion; expired/released holds are released; successful redemption converts the hold; COD cannot consume pending online-reserved capacity. RLS enabled, browser roles revoked, service_role access only.
- Online Razorpay checkout now permits coupons through server quote + atomic DB reservation. Stock and coupon capacity share the payment-intent transaction; if coupon reservation fails, stock changes roll back. Expanded PostgreSQL full-chain tests cover total quota, COD-vs-online contention, release/restore, successful capture/redemption, used coupon rejection and per-customer quota.
- Added local-only Storage backup/restore script and CI bash syntax check. It captures bucket config, Storage object policies and metadata CSV; copies objects to local disk, restores into disposable local bucket and verifies SHA-256; tests public read, anon write denial, MIME and size restrictions.
- Storage script has NOT been run: this model runtime has no Docker, Supabase CLI or psql. Therefore actual local Storage object backup/restore, checksum comparison and runtime Storage RLS policies are PENDING. Object-copy restore recreates Storage records and does not restore every original owner/timestamp/custom metadata; metadata CSV is an audit snapshot only.
- External blockers: Razorpay Test Mode key pair + webhook secret; Test Mode captured payment and refund API permission/event setup; selected India carrier sandbox/API credentials; isolated non-Production Supabase endpoint; email sender/SMTP; product HSN/GST rates. See `docs/project-1-external-credentials-checklist.md`.
- Current Development HEAD at this update: `e68265a1b620ebcdee058a3e4735121c46acfe61`; exact-head CI remains PENDING.
- No Production access/write, Vercel write test, Main merge, deployment, paid upgrade or live transaction.


## Online coupon quota and local Supabase setup — CI evidence — 2026-12-18
- `b530cd0e02f682f6e126ac212ecc4305b60ba321`: Push `50328530293` and PR `50328538922` both SUCCESS; total coupon quota race, COD-vs-online reserved quota, gateway-failure release, stock restoration, successful capture/redeem and used coupon rejection passed in the disposable full-chain PostgreSQL suite.
- `e68265a1b620ebcdee058a3e4735121c46acfe61`: Push `50328711691` and PR `50328724088` both SUCCESS; per-customer online pending coupon reservation test passed, as did full migration chain, Node tests, Stage 01, Razorpay, GST, Stage 11–14 and Next.js build.
- Added `supabase/config.toml` with isolated local project ID `looper-leap-local`, PostgreSQL 17, no seed data, localhost ports and product-images bucket settings. This is local-only config with no hosted ref or credentials.
- Local run sequence is documented in `docs/storage-backup-restore-zero-cost.md`: Docker Desktop, `supabase start`, `supabase status`, then local Storage backup/restore script. Official CLI documentation confirms local start requires a project config/container runtime and applies local migrations; recommended RAM is 7 GB.
- Current HEAD `e32c83857be06bcc1633e43fd885e6c44db39ca4`: Push `50329020546` / PR `50329028833` in progress at update; exact-head CI pending.
- Actual local Storage object backup/restore, SHA-256 comparison and Storage API RLS runtime checks remain PENDING because Docker/Supabase CLI/psql are unavailable in this model runtime.


## Online coupon hardening — verified CI — 2026-12-18
- Exact commit `40acdbcc77bea60ac7649d9e55e9fcb8206d461f`: Push `50330307286` SUCCESS; PR `50330320073` SUCCESS. All workflow steps passed: Node tests, Storage script bash syntax, migration inventory, full migration chain twice, Stage 01, Razorpay, GST, Stage 11–14, coupon concurrency and Next.js build.
- Added `online_coupon_reservation_ready()` fail-closed preflight so online coupon checkout only proceeds when payment-intent reservation, redemption-capacity and pending-coupon-term guard triggers are enabled for normal sessions.
- Added a coupon-term update guard: coupon terms/eligibility/active window/limits cannot change while an active online reservation holds capacity; usage_count-only changes remain permitted. Disposable PostgreSQL tests verify this behaviour and trigger readiness.
- Exact-head integration coverage includes total and per-customer pending quota, COD-vs-online contention, gateway failure release/stock restore, successful capture/redemption, used-coupon rejection and term immutability.
- Local Storage script metadata export uses stable common columns and the backup directory is gitignored. Local Docker Storage runtime and SHA-256 object restore still PENDING because Docker/Supabase CLI/psql are unavailable in the current execution runtime.
- Current branch HEAD before this docs update: `40acdbcc77bea60ac7649d9e55e9fcb8206d461f`; PR #29 remains open/draft/unmerged.
- Production remained untouched; no Vercel write testing, Main merge, deployment, paid upgrade or live transaction.


## Owner instruction — launch-gated backup deferral — 2026-12-18

- **Local Storage Backup/Restore and SHA-256 verification: POST-LAUNCH PENDING.** The owner explicitly deferred these until after the website is live.
- Do not run Laptop commands for backup, Docker/Supabase Local startup, Storage object copy, restore-bucket creation, hash generation, or backup rehearsal before launch. No Laptop action is authorized for this work now.
- Storage RLS and bucket-policy source review remains a separate pre-launch task. The public-read `product-images` bucket configuration (8 MiB, JPEG/PNG/WebP) and server-side upload design have source-level coverage; actual Storage API policy behavior has not been runtime-verified. Do not represent runtime RLS tests as passed.
- Continue Development-only, ₹0 work on all other pending areas: API/security review; Razorpay sandbox integration; India carrier/shipping and tracking; GST invoice implementation; returns/refund integration; mobile/desktop UI verification; and Stage 01–15 release readiness.
- Razorpay sandbox E2E remains blocked until Test Mode key pair and webhook secret are privately configured and the backend is proven isolated from Production. Refund provider E2E additionally needs a captured Test Mode payment and refund API/webhook permissions. Never use live credentials or real customer payments.
- Shipping/tracking provider E2E remains blocked until an India carrier is selected and sandbox/API credentials and webhook details are supplied. Source-level India PIN validation/tracking behavior is not proof of carrier integration.
- GST seller identity is transcribed from the uploaded amended GST REG-06 certificate; live GST Portal taxpayer status and per-product HSN/GST rates remain pending. Statutory invoice acceptance still requires isolated invoice-flow verification.
- Authenticated mobile/desktop browser E2E must not target the currently shared Production Supabase project. First positively verify an isolated non-Production Supabase URL and service-role key; otherwise perform static/source and non-writing UI checks only.
- Release gate: stages are marked COMPLETE only when implementation, exact-head CI, required isolated integration/browser evidence and external-provider verification pass. Backup/restore is excluded from pre-launch readiness by owner instruction and remains POST-LAUNCH PENDING.
- Preserve India-only Phase 1, INR and ₹0. No Production DB writes/migrations, real payment/refund, customer/order/product/inventory changes, Main merge or Production deployment. Main merge and Production deployment each require separate explicit owner approval at the end.


## API & Security Audit — request body limits — 2026-12-18
- Source audit identified unbounded request-body reads on order tracking and Razorpay webhook routes. Added a reusable streaming byte-limited JSON parser; tracking now rejects payloads above 2 KiB and webhook rejects payloads above 256 KiB before HMAC processing. The webhook verifies the exact original raw body text.
- Unit tests cover normal JSON, declared and streamed size overflow, invalid Content-Length and malformed JSON. Exact-head CI evidence pending.
- This is a source-level change only. No authenticated browser/API write tests have been run against any Supabase project. Refund E2E, GST product HSN/rate master, and Storage backup remain pending under owner constraints.


## API & Security Audit — source review and bounded payload fix — 2026-12-18
- Commit `989e961eb6217002df6ca74eb8d885e81dda2f54` adds a streaming bounded JSON reader and applies 2 KiB max to public order tracking and 256 KiB max to Razorpay webhook payloads. Webhook HMAC uses the exact original request text. Unit tests cover valid JSON, declared and streamed overflow, malformed length and malformed JSON.
- Exact commit CI: Push `50334988475`, PR `50334977065`; observed queued/in progress at documentation time. Await final conclusions.
- API inventory count: 21 route files. Admin endpoints are guarded by shared verified Supabase Auth allowlist except a legacy endpoint explicitly retired with HTTP 410. Customer order/invoice/coupon/returns endpoints verify Supabase Auth and ownership checks are present where needed. Public tracking has per-IP and per-order DB rate limits; webhook uses HMAC and event idempotency.
- RLS/RPC source review found explicit browser-role revocation and service_role grants for core tables and the reviewed Stage 01, coupon, payment, and invoice RPCs. Storage public-read bucket config is 8 MiB JPEG/PNG/WebP; upload endpoint is Admin-only and checks file signatures. Storage API runtime behavior is not tested.
- Audit status: IN PROGRESS, not complete. Continue remaining source review and automated tests. No authenticated write-capable browser/API E2E until isolated non-Production Supabase is verified. Refund E2E, GST Product Master and Storage backup remain pending as instructed.


## API & Security Audit — request limits and exact CI evidence — 2026-12-18
- Commit `989e961eb6217002df6ca74eb8d885e81dda2f54` introduced bounded tracking/webhook request body handling. First CI attempts exposed static-test expectation/import issues; those were corrected and are not considered passing evidence.
- Commit `4b7a60292dd2f29f1ad8b679b1dd3c0d1f8c7d49`: Push run `50335503411` SUCCESS, all steps including full disposable PostgreSQL suites and Next.js build passed. PR run `50335515493` all steps passed at last check; final workflow conclusion was still transitioning.
- Commit `064b693f5f5e706d39e586f1714b715b92da5d1b`: 16 KiB body cap for COD order and online payment creation; bounded customer name/address/city/state fields; request parsing now precedes expired payment hold cleanup. Added static tests. Push run `50335680209`, PR run `50335690744` IN PROGRESS at documentation time.
- API route inventory count: 21. Admin routes use shared verified allowlist authorization except one explicitly retired HTTP 410 legacy endpoint. Customer routes verify Supabase Auth; ownership checks are present on customer order/invoice/returns paths. Public tracking has IP and per-order database rate limits. Razorpay webhook uses HMAC, event ID deduplication and a 256 KiB payload cap.
- RLS/RPC source review: core tables and reviewed tracking/customer, coupon reservation, payment, webhook and invoice RPCs revoke browser-role access and grant service_role explicitly. Storage bucket is public-read with 8 MiB JPEG/PNG/WebP constraints; API uploads require Admin authorization and validate content signatures. Runtime Storage API checks are not performed.
- Audit remains IN PROGRESS. Continue source review, regression tests and exact-head CI. Authenticated write-capable browser/API testing is blocked until isolated non-Production Supabase is proven. Refund E2E and GST product master remain pending; Storage backup remains POST-LAUNCH PENDING.


## API & Security Audit — exact CI outcomes — 2026-12-18
- `064b693f5f5e706d39e586f1714b715b92da5d1b`: Push `50335680209` SUCCESS and PR `50335690744` SUCCESS. Full CI passed: 21+ Node validation tests, Storage script syntax only, migration order, full disposable PostgreSQL migration chain twice, Stage 01 tracking/customer pagination tests, Razorpay, GST, Stage 11–14, coupon/stock concurrency and Next.js build.
- `4b7a60292dd2f29f1ad8b679b1dd3c0d1f8c7d49`: Push `50335503411` SUCCESS and PR `50335515493` SUCCESS; full CI passed.
- Documentation commit `86df35c9ad1f35c339d0d1db863b85d9344eca78`: Push `50335956863` and PR `50335947262` were IN PROGRESS at update time.
- Request payload caps now cover public tracking (2 KiB), Razorpay webhook (256 KiB), COD order creation (16 KiB) and Razorpay create-order (16 KiB). Order/payment address/name fields have maximum lengths and expired-payment cleanup is after successful JSON parsing.
- API route inventory has 21 routes. Shared Admin allowlist / customer-session static route inventory tests are in CI. RLS/RPC source review confirms browser-role revocation and service_role grants for core application tables and reviewed payment/coupon/tracking/customer/GST functions. Storage bucket config is public-read, 8 MiB, JPEG/PNG/WebP; Admin image upload validates file signatures.
- Audit remains IN PROGRESS. Remaining: multipart image upload request-size/stream bounds and concurrent gallery update handling; input size bounds for other JSON endpoints; final SQL function/RLS/Storage privilege matrix. No authenticated write-capable browser/API E2E until isolated non-Production Supabase is proven.
- Refund E2E, per-SKU GST HSN/rate master and carrier sandbox are externally pending. Storage runtime policy verification is separate from Backup/Restore; all Backup/Restore and SHA-256 activity is POST-LAUNCH PENDING.


## API & Security Audit — image upload request size guard — 2026-12-18
- `7c198254d83291bc72ebb201ec864d87d497b17e` adds a 64 MiB plus multipart-overhead Content-Length ceiling before form parsing and returns 400 for malformed multipart bodies. Per-file 8 MiB and max-8 count plus MIME/signature checks remain in place.
- `39feddcf8bff8c3a6904746eae5b16db80a76af1` fixes the digit-only Content-Length validator. Push CI `50336250444` and PR CI `50336259401` IN PROGRESS at documentation time.
- Limitation explicitly retained: this is a declared Content-Length guard, not a streaming multipart byte counter; no-length/chunked upload behavior still depends on the hosting platform's body limit. Concurrent Admin gallery edits can race and are still a source-review item.
- API & Security Audit remains IN PROGRESS; do not mark complete until image-gallery concurrency and remaining per-route input limits are addressed, exact-head CI passes, and the RPC/RLS/Storage privilege inventory is complete. Browser write E2E remains blocked until non-Production Supabase isolation is proven.


## API & Security Audit — product gallery compare-and-swap — 2026-12-18
- Commit `b062850fe785084dfcecd6fbda164c8138130a16` adds `update_product_image_gallery` RPC with row lock and expected-old-value compare-and-swap. Admin upload and gallery reorder now use it; concurrent stale edits return 409 instead of silently overwriting. RPC execute is revoked from public/anon/authenticated and granted only to service_role.
- Full disposable PostgreSQL migration-chain test now verifies service_role-only grants, initial gallery write, stale update rejection, unchanged winner data and subsequent valid update. Migration inventory/order checks include the new Stage 01 migration.
- Push CI `50336729477` and PR CI `50336720419` IN PROGRESS at documentation time.
- `39feddcf8bff8c3a6904746eae5b16db80a76af1`: Push `50336250444` SUCCESS and PR `50336259401` SUCCESS.
- API & Security Audit remains IN PROGRESS until CAS exact-head CI passes and remaining request limits / RLS/RPC/Storage privilege review is completed. No write-capable browser/API tests until non-Production Supabase isolation is proven. Refund E2E and SKU GST master remain pending. Storage Backup/Restore remains POST-LAUNCH PENDING.
