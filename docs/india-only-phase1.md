# LOOPER LEAP – India-only Phase 1

## Scope decision

The first public storefront is India-only. The application must use INR (₹), Indian delivery addresses and six-digit PIN codes. Supported departments remain Baby, Boys, Girls and Maternity.

The following are disabled in this phase:
- UAE and Saudi Arabia storefront selection and market switching.
- AED and SAR price display or market-specific catalogue quotes.
- UAE/Saudi market availability toggles and pricing fields in Admin.
- International checkout and country-specific order/payment paths.

This is an application-scope restriction, not a deletion of historic data. Existing `country_pricing` values and the database column are intentionally preserved but are no longer selected for the public catalogue, exposed through the Admin products API, or used to calculate storefront prices. No database migration is required for this UI/API restriction.

## Project 1–10 branch review

| Project | Reviewed branch / evidence | India-only decision |
| --- | --- | --- |
| 1 – Foundation | No `feature/project-1-foundation` ref was found; repository evidence for a separate Project 1 branch is unavailable. | Treat current `main` foundation as baseline; do not invent missing Project 1 work. |
| 2 – Catalogue/Admin | `feature/project-2-catalogue-admin` diverges from `main` (12 commits ahead, 4 behind). | Keep catalogue, images, categories and inventory; remove international price controls from Admin. |
| 3 – Shopping experience | `feature/project-3-shopping-experience` diverges (21 ahead, 4 behind). | Keep product discovery, cart and wishlist work only after separate code review; India INR only. |
| 4 – Orders/Inventory | `feature/project-4-orders-inventory` diverges (28 ahead, 4 behind). | Preserve domestic order and transactional stock flow; do not merge the branch wholesale. |
| 5 – Payments | `feature/project-5-payments` diverges (38 ahead, 4 behind); Razorpay source and migration are on that branch, not the current `main` baseline. | Current main checkout remains COD. Do not configure or activate Razorpay until payment reservation, verification, webhook idempotency and reconciliation are tested. |
| 6 – International sales | `feature/project-6-international-sales` diverges (40 ahead, 4 behind); adds IN/AE/SA market config and market quote APIs. | Explicitly exclude AE/SA market config and quote flow from Phase 1. |
| 7 – Shipping | `feature/project-7-shipping` diverges (48 ahead, 4 behind). | Domestic shipping/admin tracking can be reviewed separately; carrier booking/live tracking are not established by the branch documentation. |
| 8 – Marketing/Retention | `feature/project-8-marketing-retention` diverges (59 ahead, 4 behind). | Marketing and coupon work is not a prerequisite for India-only launch; coupon redemption must be transactionally verified before promotion. |
| 9 – Analytics/Security/Performance | `feature/project-9-analytics-security-performance` diverges (69 ahead, 4 behind). | Review security/rate limits and analytics independently; do not infer production readiness from source files alone. |
| 10 – Final launch/Operations | `feature/project-10-final-launch-operations` diverges (79 ahead, 4 behind). | Use its runbook as a checklist only; do not merge its full branch or deploy without approval. |

The existing `integration/looper-leap-all-projects` branch is also diverged from `main` (127 commits ahead and 4 behind at review time). Its review notes identify outstanding payment stock-reservation/reconciliation, coupon transaction, migration, CI and preview-verification blockers. The integration branch must not be merged wholesale.

## Implementation notes

- StoreHeader no longer renders a country selector.
- CountryPrice formats only INR using the Indian locale.
- Product purchase and cart no longer read or depend on the `ll-country` cookie.
- Checkout is domestic-only and no longer offers an international-country switch.
- `POST /api/orders` no longer branches on an international country cookie; it validates an Indian six-digit PIN code and creates the domestic COD order.
- Public catalogue serialization strips the legacy `country_pricing` property.
- Admin product creation no longer asks for AE/SA prices. Admin products API no longer returns the legacy market pricing field. On existing product updates, the server preserves the old database field without displaying or using it.
- The current main branch does not contain the Project 5 Razorpay routes; online payment is therefore not represented as enabled by this change.

## Environment variables

Copy `.env.example` to `.env.local` for local development and configure the same values in the appropriate Vercel environment only after reviewing them.

| Variable | Exposure | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser-visible | Supabase project URL used by browser and server clients. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser-visible | Supabase publishable/anon key; access remains governed by RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only secret | Admin/server database operations. Never expose or prefix with `NEXT_PUBLIC_`. |
| `ADMIN_EMAILS` | Server-only configuration | Comma-separated allowlist of verified admin email addresses. |
| `NEXT_PUBLIC_SITE_URL` | Browser-visible | Canonical website origin for deployment/SEO configuration when consumed by the app. |

Do not put real secrets in Git. Do not configure Razorpay variables for this main-branch India-only change: the current main branch uses COD and does not contain the Razorpay payment routes. If a separately reviewed India payment release is later approved, its server-only variables are `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`; keep all secrets private and keep the online-payment kill switch off until end-to-end payment and stock-reservation tests pass.

## Validation and release gates

- Run `npm ci` and `npm run build` on the branch.
- Verify the storefront has no country selector and all product/cart/checkout prices render in INR.
- Verify legacy `ll-country=AE` or `ll-country=SA` cookies do not change displayed prices or checkout availability.
- Verify admin product creation/editing exposes only INR prices and does not erase existing legacy `country_pricing` values.
- Verify `POST /api/orders` rejects invalid/non-six-digit PIN codes and accepts only valid domestic address data.
- Verify the public catalogue response does not contain `country_pricing`.
- Review GitHub Actions and a Preview built from this exact branch head before considering any release.
- No production merge, deployment, Supabase migration, database write or live order test is authorized by this document.
