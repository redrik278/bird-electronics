# Bird Electronics v18: COD and manual bKash/Nagad payment activation

## Safety boundary
- COD does not require payment gateway credentials; only publish approved, stocked products with real prices and shipping fees.
- Manual bKash/Nagad means a **business-approved receiving account**, then **independent manual review** of each submitted provider transaction ID. It is not an API gateway and NEVER auto-confirms payment. Do not use the store contact numbers automatically as receiving accounts. Confirm the account type is permitted for commercial collections under provider rules.
- **Do not ask for PIN, password or OTP.** Only transaction reference and optional last 4 digits are collected.
- SSLCOMMERZ is explicitly deferred and remains off.
- No edits to existing /checkout or /admin; v16 production prelaunch gate is preserved. Orders cannot run on public hosting while v16 gate blocks all APIs. Do not bypass it before readiness verification.

## One-time infrastructure setup (manual and authorized)
1. Configure PostgreSQL securely (managed or self-hosted). Back up, confirm restore first, never share passwords in chat.
2. Run existing v15 migration if not already applied: `node scripts/v15/migrate.mjs --yes`.
3. Run new additive v18 migration: `node scripts/v18/migrate.mjs --yes`. Existing rows are preserved; constraint accepts COD, ssl, manual_bkash, manual_nagad.
4. Import catalog as unapproved using `node scripts/v15/catalog.mjs import --yes` and approve *real* items only after supplier, image, price, warranty, stock confirmation using `scripts/v15/manage.mjs`.
5. Set `V15_HASH_SECRET` to a securely generated 32+ character secret and use an HTTPS `V15_PUBLIC_URL`. Never commit secrets.
6. Set approved `V15_SHIPPING_DHAKA_BDT` and `V15_SHIPPING_OUTSIDE_BDT` as integer taka, then `V15_ENABLE_ORDERS=true`, `V15_ENABLE_COD=true`.
7. When your approved provider receiving account is ready, set `V18_ENABLE_MANUAL_BKASH=true`, `V18_BKASH_RECEIVER_APPROVED=true`, and `V18_BKASH_RECEIVER=01XXXXXXXXX`. For Nagad set corresponding `V18_ENABLE_MANUAL_NAGAD`, `V18_NAGAD_RECEIVER_APPROVED` and `V18_NAGAD_RECEIVER`. Don't use unverified phone numbers.
8. Restart app and test in local development: `/v15-checkout`; inspect `/api/v18/options`. Options remain hidden until configuration gates pass. Test COD and manual orders only with authorized verified test products and real backend.
9. For manual payment: place order first; pay the exact BDT amount to shown approved account, then submit transaction ID. Operator must independently compare account, transaction ID and BDT amount in actual provider statement.
10. List claims using `node scripts/v18/manage.mjs list-claims`; after verification `node scripts/v18/manage.mjs verify-claim --id UUID --actor OPERATOR --ledger-ref REFERENCE --ledger-amount EXACT_BDT --provider-ledger-checked --yes`. If invalid `node scripts/v18/manage.mjs reject-claim --id UUID --actor OPERATOR --reason not_found --yes` (only after confirming the payment is not received).
11. For COD, first mark a genuinely delivered order through the existing v15 management CLI, then after verifying the actual courier cash remittance record execute `node scripts/v18/manage.mjs verify-cod --id UUID --actor OPERATOR --courier-ref COURIER_RECEIPT --collected-amount EXACT_BDT --collection-ledger-checked --yes`. This marks COD paid only after receipt is verified.
12. Run v15 expiry worker via trusted cron/scheduled task `node scripts/v15/expire-orders.mjs` every 5 minutes. Unclaimed manual orders expire after two hours. Claims awaiting operator review do not auto-expire; review them promptly.
13. Test order idempotency, stock reservations, COD delivery, manual verification, claim rejection/stock release, cancellation and refunds in a safe nonproduction environment before any public sales.

## Business requirements still manual
- Approved product SKUs/stock/prices/warranties and rights to images.
- Real delivery charges, courier COD arrangement and return/refund policy.
- Provider-approved bKash/Nagad receiving business numbers.
- Managed PostgreSQL, HTTPS, backup/recovery rehearsal, edge anti-abuse protection and operational monitoring.
- Public ecommerce requires replacing/reviewing v16 prelaunch gate and integrating checkout with main cart. This patch deliberately does not do so.

## bKash account/merchant references
https://www.bkash.com/en/business/merchant
https://www.bkash.com/en/business/online-business
https://www.bkash.com/en/page/personal-retail-account

The account owner must apply, submit required documents and obtain approval directly from the payment provider; the installer cannot do that. Verify Nagad receiving/merchant terms directly with Nagad.

## v18.1 compatibility correction
The v16 production proxy and legacy SSLCOMMERZ API paths must remain in the project. v18.1 tests verify the existing gate blocks all order and payment endpoints in production rather than requiring those files to be absent. No existing payment gateway is activated by this update.
