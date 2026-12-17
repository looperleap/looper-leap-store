# Project 5 – Payments setup

The payment integration is source-complete on this feature branch, but it is not live until the merchant account and environment configuration are completed.

## Razorpay environment variables

Configure these only in the deployment environment (never commit real secrets):

- `NEXT_PUBLIC_RAZORPAY_KEY_ID` – optional browser-facing key identifier if needed by future UI; the current checkout reads the key ID from the server response.
- `RAZORPAY_KEY_ID` – Razorpay Key ID.
- `RAZORPAY_KEY_SECRET` – Razorpay Key Secret. Keep private.
- `RAZORPAY_WEBHOOK_SECRET` – the webhook secret configured in the Razorpay dashboard. Keep private.

## Razorpay webhook

Configure a webhook URL at:

`https://YOUR_STORE_DOMAIN/api/payments/webhook`

Subscribe to `payment.captured` and `payment.failed`. Use the same secret configured as `RAZORPAY_WEBHOOK_SECRET`.

## Checkout behavior

- Cash on Delivery remains available.
- Online payment is India-only; AE and SA checkout remain blocked.
- The server calculates prices from active catalogue records, creates the Razorpay order, verifies the payment signature and confirms the payment amount/status with Razorpay before creating the order.
- The database function locks product rows and deducts size-wise or aggregate stock in the same transaction as order creation.
- Payment metadata is stored with the order for reconciliation.
- Do not apply the SQL migration until Razorpay merchant credentials and webhook settings are ready and the schema has been reviewed.

## Not included

Refund processing, partial refunds, settlement reconciliation, tax invoices, and international payment methods are not enabled by this phase.
