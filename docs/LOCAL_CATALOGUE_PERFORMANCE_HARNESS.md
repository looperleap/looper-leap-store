# Local catalogue performance harness

## Safety boundary

This harness is for a dedicated disposable PostgreSQL database only. It does not create databases, run migrations, reset schemas, truncate tables, connect to hosted Supabase, or use Production/Staging credentials.

Set \`PERF_DATABASE_URL\` only to a database whose host is \`localhost\`, \`127.0.0.1\`, or \`::1\` and whose database name begins \`looper_perf_\`. The harness rejects remote hosts and other database names. Use a separate disposable local PostgreSQL database/cluster with the complete schema already provisioned; do not point it at the existing \`supabase_db_looper-leap-store\` database.

The harness logs its exact UUID run prefix to stderr before the first insert. SIGINT/SIGTERM stop new work, terminate tracked psql children, then attempt cleanup through a fresh psql process/connection. Cleanup is restricted to that exact UUID prefix and is followed by a count query; success requires zero remaining matches. A cleanup connection failure is reported as a blocker, not silently ignored. Never run it against a database containing real catalogue data.

A hard kill (SIGKILL), OS crash, power loss, or machine shutdown cannot run JavaScript cleanup. In that case, use the logged prefix and the explicit recovery command below. Recovery validates loopback PostgreSQL, a looper_perf_* database, and an exact 32-hex UUID prefix; it requires an explicit confirmation flag and verifies zero remaining rows. Review the database and prefix carefully before confirming.

## Prerequisites

- Node.js 20 or later.
- PostgreSQL \`psql\` client.
- A dedicated local disposable database named, for example, \`looper_perf_catalogue\`.
- The full reviewed schema, including \`products.stock_by_size\`, \`products.image_urls\`, Merchant apparel columns, and \`storefront_products\`.
- A local database user with permission to insert/delete synthetic rows and read query statistics.

The harness does not apply any migration. Database preparation is a separate controlled step and must not use the existing Local database, shared Staging, or Production.

## Run

\`\`\`powershell
$env:PERF_DATABASE_URL = "postgresql://USER:PASSWORD@127.0.0.1:5432/looper_perf_catalogue"
node scripts/local-catalogue-perf.mjs --self-test
node scripts/local-catalogue-perf.mjs --profile 1k
node scripts/local-catalogue-perf.mjs --profile 10k
node scripts/local-catalogue-perf.mjs --profile 100k
# Only after a hard interruption; use the exact prefix printed to stderr
node scripts/local-catalogue-perf.mjs --recover-prefix llperf_<32-hex-uuid>_ --confirm-recovery
Remove-Item Env:PERF_DATABASE_URL
\`\`\`

Do not paste the connection string into chat or commit it. Keep it in the local shell only.

## Workloads and evidence

The harness inserts 1K, 10K and 100K deterministic synthetic products, each with four sizes, size-wise stock JSON, apparel attributes and two image metadata URLs. For each profile it measures:
- storefront listing and pagination;
- category filtering;
- substring product search;
- product detail retrieval;
- inventory lookup;
- read-only mock-checkout product lookup;
- a 20-request concurrent listing burst;
- import duration and rows/second;
- p50/p95/p99, query plans with \`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)\`, index sizes and database size/connection snapshot.

Output is JSON. Preserve the output with the commit SHA, host hardware, PostgreSQL version, and date before comparing runs. These numbers include local \`psql\` process and connection startup overhead and are not equivalent to production HTTP endpoint latency. The mock-checkout scenario is a read-only product lookup, not a real payment or order flow. The repository has no dedicated CSV/JSON product-import API in this checkpoint; the import measurement is a synthetic SQL bulk insert, not an application import endpoint benchmark. Database resource counters are captured, but PostgreSQL container CPU/RAM must be recorded separately from a read-only Docker stats snapshot if those host-level metrics are required.

## CI

GitHub Actions runs syntax validation, percentile self-test, and automated argument/prefix/cleanup/recovery safety tests. CI does not execute the 1K/10K/100K data load and does not connect to a developer database. The full migration-chain test runs in its own temporary PostgreSQL database in CI.


## Interruption and recovery limits

SIGINT and SIGTERM are handled cooperatively: no new profile/scenario starts after the signal; tracked psql children receive SIGTERM and then SIGKILL after a short grace period; cleanup is attempted using a new psql process. A database statement already committed before a connection is terminated can leave synthetic rows, which is why cleanup uses the run UUID prefix rather than relying on transaction rollback. A hard kill or host failure cannot guarantee cleanup. Preserve the stderr line containing `EXACT_RECOVERY_PREFIX`; after confirming the target is the dedicated disposable loopback database, run the recovery command above. Recovery is idempotent and fails unless the exact-prefix count is zero. Never use a wildcard prefix or manually delete unrelated rows.
