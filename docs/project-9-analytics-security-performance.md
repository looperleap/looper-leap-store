# Project 9 – Analytics, Security & Performance

## Implemented in this branch
- Admin-only analytics endpoint and dashboard: last-30-day revenue and order trends, average order value, order statuses, COD/online payment counts, customer count, product/category counts, low-stock items, active campaigns and newsletter subscribers.
- Security response headers: HSTS, frame denial, MIME sniffing protection, referrer policy, reduced browser permissions, and removal of the `X-Powered-By` header.
- Database-backed atomic rate limiting for public order tracking, coupon validation and newsletter opt-in. Limits are shared across serverless instances and return HTTP 429 with `Retry-After` when exceeded.
- SQL indexes for order date/status, customer order history, active product/category lookup and rate-limit maintenance.

## Routes
- `GET /api/admin/analytics` – administrator-only analytics payload.
- `/admin/analytics` – administrator analytics dashboard.
- `/admin` – Analytics navigation entry.

## Setup and data notes
- Apply `supabase/migrations/20261217_project_9_analytics_security_performance.sql` before enabling the rate-limited public endpoints. Migration source is committed only; it has not been executed against Supabase.
- The rate limiter fails closed (503) if the database or rate-limit RPC is unavailable. Configure and apply the migration before relying on these endpoints.
- Analytics reads the most recent 10,000 orders in the 30-day period, up to 5,000 products, 1,000 registered users, 1,000 campaigns and 5,000 newsletter records. Counts can be lower than true totals if the store exceeds these caps; use database-side aggregate queries/pagination for larger scale.
- Revenue is the sum of non-cancelled recorded order totals. It is not accounting revenue, settled funds, tax-inclusive net sales, or a reconciliation report.
- Security headers include HSTS and should only be used on HTTPS production domains. The CSP is intentionally not enabled here because the current storefront loads Razorpay checkout and externally hosted product images; define a tested allowlist before introducing CSP.
- No Vercel build/deployment and no Supabase database execution were performed for this code-only project.
