# Project 5 – Payments setup

The Razorpay API integration is present on the integration branch, but online checkout is intentionally feature-gated OFF. This is a safety hold, not a live payment launch.

## Environment variables
- `RAZORPAY_KEY_ID` – server-side Razorpay Key ID.
- `RAZORPAY_KEY_SECRET` – server-side private key.
- `RAZORPAY_WEBHOOK_SECRET` – webhook signing secret.
- `RAZORPAY_CHECKOUT_ENABLED=false` – server-side kill switch; must remain false until the safeguards below pass.
- `NEXT_PUBLIC_RAZORPAY_CHECKOUT_ENABLED=false` – hides the online payment option in the storefront.

Never commit real credentials. Do not enable the flags just because credentials exist.

## Required before enabling online checkout
1. Implement and apply a reviewed stock-reservation/expiry mechanism so inventory is reserved before payment is captured, including cleanup of abandoned payments.
2. Add idempotent payment/order reconciliation for the case where Razorpay captures money but order creation fails.
3. Verify webhook idempotency and reconciliation of captured, failed, refunded and disputed payments.
4. Run Razorpay test-mode end-to-end cases, including simultaneous checkouts for the last unit of a size.
5. Confirm the refund/support workflow and customer notification process.

Until these conditions pass, Cash on Delivery is the only checkout method exposed. AE and SA remain closed. The payment SQL migration remains source-only and has not been applied.
