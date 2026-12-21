# LOOPER LEAP – Staging Performance Verification Plan

## Purpose and safety

This is a test plan only. No benchmark is run against shared Staging or Production by this document.

- Use local Supabase Docker and synthetic catalogue data first.
- Use zero-cost permitted tooling only.
- Never import synthetic data into shared Staging without separate written approval and a dedicated isolated dataset.
- Do not use real customer, order, payment, address, or inventory data.
- Payment gateway calls must be mocked; no live payment tests.
- Keep the target scale at 10,000 and 100,000 products. One million products is not a requirement.

## Existing coverage observed

The current CI includes:
- PostgreSQL migration-chain and functional database tests.
- API runtime security tests, including large order/return history pagination.
- Public Playwright browser E2E.
- Production build and browser bundle service-role secret check.

A dedicated local-only synthetic benchmark harness is now available at `scripts/local-catalogue-perf.mjs`, with run instructions in `docs/LOCAL_CATALOGUE_PERFORMANCE_HARNESS.md`. CI runs only its syntax and percentile self-tests; it does not run large datasets. Existing tests establish correctness, not capacity or latency at catalogue scale.

## Synthetic dataset profiles

| Profile | Products | Variants | Images |
|---|---:|---:|---:|
| Small baseline | 1,000 | 3,000 | 3,000 |
| Target A | 10,000 | 30,000 | 30,000 |
| Target B | 100,000 | 300,000 | 300,000 |

Generate deterministic synthetic records with stable IDs, realistic product names/categories/sizes, varied active/archive states, stock-by-size JSON, and image metadata. Use local placeholder image assets or metadata-only fixtures; avoid mass external downloads.

## Workloads

1. **Search and filtering:** exact/prefix/substring search, category filters, size/availability filters, sorting, pagination, empty results, and common query combinations.
2. **Variants and images:** products with 1–8 sizes and 1–6 image URLs; verify product detail and image gallery reads, missing-image fallback, and availability projection.
3. **Admin catalogue:** list/search/filter across active and archived products, bounded pagination, create/update validation, low-stock summary, and image metadata operations using local Storage.
4. **Imports:** synthetic CSV/JSON batches of 100, 1,000 and 5,000 products; validate rows, reject malformed rows, measure transaction duration and memory, and verify idempotent retry behaviour.
5. **Checkout:** mock payment gateway and use isolated local database. Test stock reservation, duplicate idempotency keys, competing reservations, payment success/failure callbacks, retry, and reservation release. Never charge a real card.

## Concurrency and run protocol

For each profile, use a controlled ramp of 1, 5, 10, then 20 concurrent virtual users. Only increase beyond 20 in the isolated local environment after confirming the previous step is stable. Run each workload for a short warm-up followed by a fixed measurement window, and repeat at least three times.

Do not run a full 100K import and a high-concurrency checkout workload simultaneously. Separate read-heavy catalogue tests from write-heavy import/reservation tests.

## Measurements

Capture:
- p50, p95 and p99 response latency by endpoint/workload.
- Requests per second and completed operations.
- HTTP/database error rates and timeout counts.
- PostgreSQL CPU, memory, active connections, locks and slow-query plans.
- Index sizes and total database size before/after each profile.
- Import throughput, rejected-row counts and peak process memory.
- Checkout reservation conflicts, duplicate-key reuse, and inventory consistency.

Record environment, commit SHA, dataset seed, concurrency, duration, and test output for every run.

## Acceptance gates

- No cross-customer data exposure or authorization bypass.
- No inventory over-allocation or duplicate order/payment side effects.
- No unexplained 5xx responses or database errors.
- p95/p99 targets must be agreed against the actual free-tier local hardware before the run; do not invent a pass threshold in advance.
- Compare query plans before and after the pending indexes. Do not create or drop indexes based only on assumed benefits.
- Re-run correctness and migration-chain tests after any performance-related code or schema change.

## Pending migration considerations

The four pending migrations remain unapplied:
- Storefront product availability.
- Product trigram search indexes.
- Merchant apparel attributes.
- Storefront Merchant apparel projection.

The trigram migration uses ordinary transactional CREATE INDEX statements, which can block writes during index construction. Schedule it only in an approved low-write maintenance window, and measure index size and write overhead on the isolated local dataset first. Do not substitute CREATE INDEX CONCURRENTLY inside the existing transaction without redesigning the migration and verifying the migration runner's transaction behaviour.

## Evidence status

- 1K / 10K / 100K harness: IMPLEMENTED; full local benchmark NOT RUN.
- Harness percentile self-test: scheduled in Development CI; not yet confirmed passing.
- Shared Staging load test: NOT AUTHORIZED / NOT RUN.
- Production load test: PROHIBITED.
