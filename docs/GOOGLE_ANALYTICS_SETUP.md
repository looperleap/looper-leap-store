# Google Analytics 4 – LOOPER LEAP

## Configuration

Set `NEXT_PUBLIC_GA_MEASUREMENT_ID` in the appropriate Vercel environment after creating the GA4 web data stream. The value must be a GA4 Measurement ID in the form `G-XXXXXXXXXX`. No secret API key is required.

## Consent and privacy

- GA4 is not loaded until a visitor accepts analytics.
- Visitors can reject analytics or reopen Privacy settings.
- Advertising storage, ad user data and ad personalization remain denied.
- The event allow-list contains only `view_item_list`, `view_item`, `add_to_cart`, `begin_checkout` and `purchase`.
- Event payloads are explicitly allow-listed. Customer name, email, phone, address and PIN code are never sent.
- Purchase events are deduplicated by transaction ID in local storage.
- No Google Analytics data is collected until a Measurement ID is configured and consent is granted.

## Ecommerce events

The storefront emits product-list views, product views, add-to-cart, begin-checkout and purchase events. All monetary values use INR.
