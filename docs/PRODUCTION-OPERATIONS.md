# Bird Electronics v15 — deployment, operations and production gates

## Scope and integration boundaries

v15 is an **additive** commerce-operations subsystem for the existing Next.js v14.7 website. It does not overwrite the current homepage, checkout, brand logos, admin auth, historical 1,413 research records, or existing PostgreSQL tables. It adds a separately navigable `/v15-checkout` flow and `/api/v15/*` endpoints; the old `/checkout` remains unchanged. The new engine is **disabled by default** until a merchant verifies and approves real inventory, delivery fees, HTTPS and payment settings. Do not treat successful compilation as evidence that the site can handle Facebook-scale traffic or process real transactions.

## Installation order — once-only package

1. Download the ZIP into the Windows folder and run `APPLY_BIRD_V15.ps1 -ProjectPath 'G:\bird-electronics'`. It makes backups and runs offline tests + active lint/typecheck/build.
2. Run the production-readiness checker and inspect `research/catalog/v15-production-readiness.json` (unmet conditions are expected initially).
3. Set up managed PostgreSQL with backups, TLS, restricted network access and rotation for DB credentials. The installer does not create databases or edit `.env.local`.
4. With authorization, run `node scripts/v15/migrate.mjs --yes` on the correct database (additive migration only). Back up and verify restoration before making database changes.
5. Audit research products: `node scripts/v15/catalog.mjs audit`. Then, after review, `node scripts/v15/catalog.mjs import --yes`. This imports unapproved candidates only: price=0, stock=0, active=false.
6. Use `node scripts/v15/manage.mjs list-products` and `node scripts/v15/manage.mjs approve --id <32hex> --price 70000 --stock 2 --supplier-verified --warranty-verified --image-rights-verified --yes` for **genuinely verified** items only. You must inspect invoices, image-use rights, warranty and stocking before using those flags. Approval creates an audit entry.
7. Set actual approved BDT shipping fees, receipt hash secret and `V15_ENABLE_ORDERS=true`. For COD also `V15_ENABLE_COD=true`. The `/v15-checkout` page is an independent checkout; explicitly link it from the existing storefront after end-to-end testing. Never promise instant purchase from research-only product listings.
8. Enable SSLCOMMERZ sandbox only after opening a merchant sandbox account. Set `V15_PAYMENT_ENV=sandbox`, `V15_ENABLE_SANDBOX_PAYMENTS=true`, configured credentials, and an HTTPS callback URL. Validate via the provider's Order Validation API and IPN. Never trust browser callback alone. Live payments require a separate merchant approval and `V15_ENABLE_LIVE_PAYMENTS=true`.
9. Run `node scripts/v15/expire-orders.mjs` via scheduled worker (e.g., every 5 minutes). This returns reserved stock for expired unpaid sessions. Late gateway validation is marked manual review. Run `node scripts/v15/manage.mjs list-orders` to reconcile orders, and manage carrier fulfillment separately.
10. Use `node scripts/v15/readiness.mjs --strict`, `node scripts/v15/smoke.mjs https://your-domain` and load tests from an external network. **Do not enable live processing until all operational gates pass and a real sandbox order/refund exercise succeeds.**

## Architecture for high traffic

- CDN + WAF + HTTPS + proper edge rate limiting, image optimization, bot protection, and independent Node server instances; do not expose Next.js directly.
- Managed PostgreSQL with strong backups, controlled connection pooling, queries using server-side amounts, unique idempotency IDs and row locking for inventory.
- Never put sensitive customer/order APIs behind public caching; static/catalog pages can use CDN caching with explicit invalidation. Multiple Next.js replicas need coordinated cache/tag strategies.
- Scale based on measured traffic and SLA; no finite architecture promises to handle unlimited traffic. Follow current Next.js multi-instance and cache guidance at https://nextjs.org/docs/app/guides/self-hosting.
- The included `deploy/nginx-v15.conf.template` provides a **sample**, not production-ready automatic TLS certificates. Security review, backups, penetration/load testing, provider contracts and monitoring remain operational requirements.

## Payment and identity safeguards

- Personal information is kept in PostgreSQL under the operator's access control, not in the research index or client-side product catalog.
- Rate limits must be enforced at the edge for login, checkout and IPN. The sample database also limits repeated checkout attempts by hashed phone in ten-minute windows.
- This release does not expose a public staff/admin API. Admin operations use a local OS-controlled CLI. Existing admin authentication remains unchanged, pending a safe integration with the actual repository.
- Customer payment confirmation depends on SSLCOMMERZ's server-side validation of transaction ID, amount, currency, status and risk level. Invalid responses are rejected; high-risk or late responses require manual review.
- User-facing refund automation is not enabled. Merchant refunds must follow documented provider workflows and customer support approval; a manual audit trail is required.
- Security secrets must be stored in production secret management, not Git. `.env.local` is intentionally never modified automatically.

## Caveats

Because the user's live `G:` drive and complete v14.7 source repository are not accessible from this chat, the release is designed as an **additive, fail-closed implementation**. It cannot verify the existing legacy order/payment routes, link the existing cart automatically, or perform real production transactions. The installer checks compatibility, runs available tests, and rolls back if Next.js rejects the added routes. Manual reconciliation of existing and new checkout paths is required before publishing v15 shopping links.

### Local performance smoke

`node scripts/v15/load-smoke.mjs http://127.0.0.1:3000 40` performs at most 100 requests with concurrency at most 5, exclusively against the local machine. This detects basic regressions and is **not** a substitute for external production load testing under representative customer and admin traffic.

### Why this release does not automatically overwrite `/checkout`

The previous site has its own payment and order implementation. Replacing those routes without reviewing their source and existing authentication would be unsafe. v15 therefore provides a tested, isolated commerce flow under `/v15-checkout` and `api/v15` that can be integrated into the existing cart after an explicit compatibility review.

### Windows smoke-test helper and optional CI

With `npm.cmd run dev` running in a separate PowerShell window, run `powershell.exe -ExecutionPolicy Bypass -File scripts/v15/RUN_V15_LOCALLY.ps1 -ProjectPath G:\bird-electronics`. The `deploy/github-actions-v15.template.yml` file is a CI template; review it before copying into `.github/workflows` because CI configuration has repository-wide effects.
