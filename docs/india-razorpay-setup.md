# India-only Razorpay payment setup

The India checkout includes Razorpay order creation, server-side signature and captured-payment verification, webhook verification, and database-backed stock reservations. It is not live until the reviewed migration is applied and the merchant account credentials are configured.

## Server-only environment variables

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Never commit these values or expose them with a `NEXT_PUBLIC_` prefix.

## Webhook

Configure `https://YOUR_STORE_DOMAIN/api/payments/webhook` for both `payment.captured` and `payment.failed` events, and use the same secret as `RAZORPAY_WEBHOOK_SECRET`. The captured event confirms paid orders; the failed event records failed attempts while keeping an unexpired stock reservation available for retry.

## Database activation gate

The migration `20261217194000_stage10_india_razorpay_payments.sql` is source-only. It creates a 15-minute stock reservation, atomic order confirmation, and expiry-based stock restoration. Do not execute it against Production until a verified backup and explicit approval are available.

Coupon-based online checkout additionally requires the Stage 12 coupon migration to have been activated. Failed payment attempts retain the stock reservation until expiry so the customer can retry. Refunds and settlement reconciliation remain separate operational workflows.
