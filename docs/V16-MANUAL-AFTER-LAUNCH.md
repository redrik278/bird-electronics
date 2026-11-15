# Bird Electronics: manual business approvals (intentionally deferred)

**Public v16 site is a prelaunch/marketing presence only. There are no public prices, stock promises, product imagery, carts, admin functions, order APIs or payments.** The existing full development storefront remains accessible with `npm run dev` on the operator's machine. In a production deployment, the v16 request gate rewrites ordinary pages to `/launch` and blocks all commerce/data APIs.

## Pending manual approvals
1. Validate every sellable SKU/model, supplier invoice, warranty and actual available inventory. Research count 1,413 is not verified sellable inventory. Never bulk-mark rows as approved.
2. Verify commercial image rights or replace unlicensed product photos with licensed supplier photos. Vector wordmarks previously recreated require brand-asset verification.
3. Set approved public BDT prices, sales taxes (where applicable), returns and warranty disclosures.
4. Approve real delivery fees, service area, COD support, carrier contracts and delivery SLA.
5. Set up production PostgreSQL with backup/restore and credential rotation. Run `node scripts/v15/migrate.mjs --yes` only after real backups and authorization. Use the v15 merchant CLI to approve individual products; do not automatically import as active.
6. Obtain SSLCOMMERZ sandbox and, later, live merchant credentials. Run complete server-side validation, risk checks, provider reconciliation, return/cancel and refund tests. Never use dummy successful transactions to satisfy readiness.
7. Purchase/configure a domain and hosting plan that permits commercial business use. Vercel Hobby is not for commercial deployments; choose Pro or another compliant platform. Verify HTTPS and public CDN/WAF behavior.
8. Integrate and separately test the original `/checkout` with verified v15 order APIs. The production v16 gate must remain in place until reviewed integration actually replaces old payment/order paths.
9. Run true external security/load tests and tested disaster recovery. Production requests must be monitored and backups rehearsed.

## Publishing without sales

You can publish the honest landing page today with Vercel CLI or with a TLS-enabled Next.js host. Use `scripts/v16/PUBLISH_BIRD_V16.ps1 -Production -CommercialHostingConfirmed` only on a commercial-compliant hosting account; it never purchases a plan or sets up billing. The script stages a production deployment without changing domains, smoke-tests the guarded website using `vercel curl`, then promotes the tested build. If a test fails the domain stays on the previous deployment. It cannot run without your login/link permissions.

## Why the original storefront is hidden publicly

The v15 readiness log reported 0/16, and the original 1,413-row research catalog is not verified stock. Publishing prices, product photos or checkout before actual rights and stock verification would be misleading. The public marketing page makes no availability or price claims; *successful deployment is not a 16/16 commerce-readiness certificate*.
