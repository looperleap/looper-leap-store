# Project 7 – Shipping & Tracking

## Delivered

- Admin can save courier name, tracking reference, HTTPS tracking URL and estimated delivery date for each order.
- Marking an order Shipped requires courier name and tracking reference.
- Server records shipped and delivered timestamps when those status transitions occur.
- Existing order status transition restrictions and cancellation/restock flow remain in place.
- Customers see shipment details and a secure external tracking link in My Orders.
- Tracking URLs must use HTTPS and cannot contain embedded credentials.
- Estimated delivery is clearly a seller-entered estimate, not a carrier guarantee.

## API

- `GET /api/admin/orders`: returns shipping fields for admin users.
- `PATCH /api/admin/orders`: updates order status and shipping details with admin authorization.
- `GET /api/account/orders`: returns shipping metadata only for the authenticated customer's own orders.

## Database

Apply `supabase/migrations/20261217_project_7_shipping_tracking.sql` before using these fields. The migration is committed as source only; it has not been executed.

## Not included

- No courier account integration, rate shopping, label generation, pickup scheduling, live tracking-event synchronization or carrier booking.
- No shipping prices or delivery promises are assumed. Confirm carrier contracts, parcel weight/dimensions, destination serviceability, export documentation, customs, taxes and returns before opening international checkout.
- UAE and Saudi ordering remain disabled by Project 6 until country-specific payment, shipping, tax and legal readiness is approved.
- No Vercel deployment or Supabase database operation was performed.
