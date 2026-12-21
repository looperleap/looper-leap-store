# Merchant apparel schema migration review

Status: REVIEW REQUIRED — NOT APPLIED. No Staging or Production database was accessed or modified for this review.

## Files
- `20261221130000_merchant_apparel_attributes.sql`: adds nullable text attributes to `public.products`, validates gender and age-group values for future writes, and grants column-level SELECT to `anon` and `authenticated`.
- `20261221131000_storefront_merchant_apparel_projection.sql`: appends the six attributes to the existing `public.storefront_products` security-invoker/security-barrier view and restores view SELECT grants.

## Findings
- Additive columns are nullable and have no fabricated defaults; existing rows remain valid and unpublished in the Merchant feed until explicit values are entered.
- Gender and age-group checks are `NOT VALID`: PostgreSQL enforces them for new/updated rows without scanning legacy rows during constraint creation. Existing invalid values still need a separate audit before validation.
- The DO block uses dollar quoting and guards constraint creation by name. Before execution, confirm constraint names are unique within the schema and check whether equivalent constraints already exist.
- The projection migration appends fields after existing view columns, preserving the existing view column order. Confirm the live Staging view definition exactly matches the assumed prior migration before any future approval.
- The view uses `security_invoker=true`; underlying `products` RLS and column privileges remain relevant. Column-level SELECT grants must be reconciled with existing table-level grants and RLS policies. No policy is weakened by these statements.
- The migration does not add SKU/GTIN, backfill colour/gender/age, or change stock/payment/customer data.

## Risks / required preflight
1. Verify the exact deployed `products` schema and current grants in a read-only schema snapshot.
2. Verify `storefront_products` definition and all dependent functions/views before applying the replacement view.
3. Check for pre-existing column names and constraint-name collisions.
4. Confirm anon/authenticated access is limited by existing RLS and that only intended public apparel metadata is exposed.
5. Test migration order on an isolated disposable PostgreSQL database, not Staging or Production.
6. Review whether product variants are represented as rows or as `sizes`/`stock_by_size` JSON/arrays. Current proposal is product-row-level attributes; it does not create a normalized variant table.

## Rollback considerations
- Dropping the six columns is destructive to any data entered after migration. Do not use a blind rollback after Admin data has been populated.
- A safer rollback is to first revert the public view projection and revoke the new column-level grants, then retain columns until data-retention approval is obtained.
- If columns must be dropped, take an approved backup and verify no application code or view depends on them. This review authorizes no rollback execution.

## Decision
NOT APPROVED FOR EXECUTION. Migration syntax is statically reviewed only; it has not been run against PostgreSQL. Obtain a schema snapshot and explicit approval before any database execution.