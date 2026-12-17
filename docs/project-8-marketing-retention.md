# Project 8 – Marketing & Retention

## Included
- Admin-only campaign creation for percentage or fixed-value coupons.
- Minimum order, optional maximum discount, usage limit, start/end dates, market targeting (IN, AE, SA), and active/inactive controls.
- Public server-side coupon validation. Discount calculations use campaign values from the database, not browser-supplied discount amounts.
- Newsletter opt-in requires a valid email and explicit consent; consent timestamp and source are recorded. A previous opt-out can only be reactivated through a new explicit opt-in.
- Admin-only API returns campaign and subscriber consent/status records.

## API
- GET /api/admin/marketing – list campaigns and subscribers (admin only).
- POST /api/admin/marketing – create a campaign (admin only).
- PATCH /api/admin/marketing – activate/deactivate a campaign (admin only).
- POST /api/marketing/coupon – validate a coupon for a market and subtotal.
- POST /api/marketing/subscribe – record explicit newsletter consent.

## Setup and limitations
- Apply supabase/migrations/20261217_project_8_marketing_retention.sql in the intended Supabase project before using these endpoints. The migration is committed as source only; it has not been executed.
- Coupon validation currently returns a server-side quote only. Checkout/order creation and payment capture do not yet redeem coupons or deduct discounts. Do not advertise coupon discounts as applied to an order until redemption is integrated transactionally.
- Newsletter consent records are stored, but no email/SMS provider is connected. Welcome campaigns, scheduled newsletters, abandoned-cart reminders and unsubscribe links in outbound messages require provider and delivery workflow setup.
- No Vercel build/deployment or Supabase database operation is performed as part of this code-only project.
