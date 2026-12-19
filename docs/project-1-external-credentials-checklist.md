# Project 1 — external configuration and credentials checklist

Do not paste secrets into ChatGPT, GitHub issues, source files, or this document. Configure them privately in the relevant provider dashboard/environment.

| Item | Required configuration | Stages blocked | Safe handling |
|---|---|---|---|
| Razorpay Test Mode | Test Key ID, Test Key Secret, webhook signing secret; confirm the key pair is Test Mode | 10, 14 | Add only to a verified isolated Development/Preview environment after its Supabase URL and service-role key point to a separate non-Production database. Never use live keys for tests. |
| India shipping carrier | Carrier/provider selection, sandbox account/API key, API secret/token, API base URL and test tracking/AWB documentation | 07, 11 | Keep credentials server-side. Test create-shipment, label/AWB, tracking updates, delivery and failure callbacks only in sandbox. |
| Isolated Supabase test backend | Local Supabase stack (₹0) or a separately approved non-Production project; its own URL, publishable/anon key and service-role key | 01–05, 07–14 browser/API E2E | Prefer local Docker stack. Never reuse Production project ref, URL, anon key or service-role key. The current laptop checkout/config must be reconciled before local services are started. |
| Email sender / SMTP | Verified sender address/domain, SMTP host/port/user/password or provider API key, SPF/DKIM configuration | 08 and Auth email-delivery acceptance | Store only in private environment variables/provider settings. Test with non-customer test addresses. |
| GST product master data | HSN code and applicable GST rate for each sellable product/style | 13 | Seller legal identity, GSTIN, registered address, State Code and PIN are transcribed from the uploaded amended GST REG-06 certificate. HSN/rate are per-product data, not seller credentials; validate with the business's tax adviser before statutory invoices. |

## Current source-side work already implemented

- India-only storefront and INR pricing paths.
- Razorpay reservation, verification and webhook code plus disposable PostgreSQL concurrency/idempotency tests.
- India PIN validation, tracking number handling and order status transitions.
- Coupon redemption concurrency and stock-consistency tests; online-payment coupon checkout remains fail-closed pending atomic quota reservation.
- GST seller certificate details and GST-inclusive pricing in Development configuration.
- Return/refund settlement audit fields and duplicate-reference protection. The application records external settlement evidence; it does not yet prove that a Razorpay refund was executed.

## Do not proceed until

1. The non-Production database endpoint is positively identified and separated from Production in every environment.
2. Provider credentials are confirmed as sandbox/test credentials and stored privately.
3. CI passes on the exact Development commit.
4. Browser/API tests are executed only against the isolated backend.


## Refund provider integration — additional requirements

- Razorpay Test Mode Key ID and Key Secret for authenticated refund API calls (same Test Mode API credentials as order/payment sandbox; do not use Live credentials in tests).
- A successful captured Test Mode payment ID and matching order ID to create and verify a sandbox refund.
- Confirm the Razorpay account's refund API permissions and webhook subscription for refund lifecycle events supported by the account.
- Test duplicate refund request handling using a stable idempotency key/reference; the current Stage 14 application records a manually supplied settlement reference and does not call Razorpay or prove an external refund occurred.
- Live refund execution remains disabled until separate explicit owner approval. Never test against a real customer payment.
