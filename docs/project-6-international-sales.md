# Project 6 – International Sales

## Scope delivered in this phase

- A single market configuration for India (IN), United Arab Emirates (AE) and Saudi Arabia (SA).
- Public market status endpoint: `GET /api/market`.
- Server-calculated catalogue quote endpoint: `POST /api/market/quote`.
- Country-specific currency and locale metadata: INR / en-IN, AED / en-AE and SAR / en-SA.
- Product prices are read from the active product catalogue. India uses `sale_price` / `mrp`; UAE and Saudi Arabia use `country_pricing.AE` / `country_pricing.SA` only when that market price is explicitly enabled.
- Product IDs, sizes, quantities and prices are validated on the server. Browser-submitted prices are never trusted.
- Quote responses are marked no-store and do not expose inventory quantities.
- UAE and Saudi Arabia remain catalogue-only. Their checkout is explicitly disabled in the shared market configuration and the existing order/payment APIs continue to enforce the India-only rule.

## Market readiness

| Market | Catalogue | Currency | Checkout |
| --- | --- | --- | --- |
| India | Enabled | INR | Enabled (existing COD / Razorpay setup) |
| UAE | Enabled when product has an enabled AE price | AED | Disabled |
| Saudi Arabia | Enabled when product has an enabled SA price | SAR | Disabled |

## Before enabling UAE or Saudi checkout

The business must complete and approve, separately for each country:

1. A supported payment provider and merchant account.
2. Shipping carrier, delivery zones, rates, returns and tracking.
3. VAT / import duty treatment and compliant customer invoices.
4. Country-specific terms, privacy, returns and consumer disclosures.
5. Address and phone validation for the destination country.
6. End-to-end test orders, refunds and reconciliation.

Do not enable international checkout by changing a UI flag alone. The order creation, payment verification, tax and shipping services must all support the market first.

## API

### GET /api/market

Returns the selected market (from the `ll-country` cookie), all supported market display settings and explicit international ordering status.

### POST /api/market/quote

Request:

```json
{
  "items": [
    { "id": "PRODUCT_UUID", "size": "6-9M", "quantity": 2 }
  ]
}
```

The server returns validated line prices and a catalogue subtotal in the selected market currency. Shipping, tax and final total are deliberately null until configured. UAE and Saudi responses are quote-only and cannot be used to place orders.

## Deployment and database

- No deployment was performed for Project 6.
- No Supabase SQL or database operation was performed.
- This phase uses the existing `country_pricing` product column from the earlier catalogue migration.
- The existing country selector cookie remains `ll-country`.
