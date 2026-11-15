# Bird Electronics — All-in-One Local Build

This release provides an original responsive storefront, category filtering, product details,
local cart, wishlist, comparison, checkout UI, login/register routes, PostgreSQL schema,
admin product and order endpoints, initial PC Builder, COD order flow,
SSLCOMMERZ hosted-payment adapter, health checks, CI and local load-test script.

## Installation on Windows

1. Stop the running `npm run dev` in all PowerShell windows (`Ctrl+C`).
2. Extract `Bird_Electronics_All_In_One.zip` anywhere, for example `F:\Downloads\Bird_Electronics_All_In_One`.
3. Open PowerShell in extracted directory and run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\INSTALL_BIRD_ELECTRONICS.ps1 -ProjectPath 'G:\bird-electronics'`.
4. The installer backs up overwritten files inside `.bird-install-backups`, copies the payload,
   installs `postgres` + `lucide-react`, then runs lint, typecheck and build.
5. Run `cd G:\bird-electronics; npm.cmd run dev`, open `http://localhost:3000`.

## Local demo vs real operation

**Default demo:** The catalog is a curated collection of fictitious Bird-branded sample items,
with illustrative prices, emoji illustrations and sample stock numbers. The page displays a
warning. Cart/wishlist/compare and PC Builder are interactive in the browser.
**Real store:** Configure a PostgreSQL database, set `DATABASE_URL`, run `npm run db:init`,
create an administrator, and add verified, genuine product records through admin.
Without a database, registration, account login and order placement return `503`.

To configure:
- Copy `.env.example` to `.env.local` (existing `.env.local` is never overwritten).
- Set a PostgreSQL TLS connection string in `DATABASE_URL`; keep secrets off Git.
- Run `npm.cmd run db:init`.
- For the **one-time admin bootstrap**, set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (16+ characters)
  and `ADMIN_BOOTSTRAP=YES` in the current PowerShell process; run `npm.cmd run admin:create`,
  then **clear** those environment variables.
- Go to `/login` then `/admin`. The bootstrap refuses to elevate an existing account.
- For online payments, configure `SSL_STORE_ID`, `SSL_STORE_PASSWORD`, `SSL_MODE=sandbox`, and
  public HTTPS `NEXT_PUBLIC_SITE_URL`. Complete sandbox and production validation with the
  merchant before enabling payments.
- Schedule `npm.cmd run db:release-expired` every few minutes in the production environment;
  otherwise abandoned payment attempts can keep stock reserved.

## Safety and limitations

**Not launch certified.** A complete, high-volume e-commerce launch also requires verified
inventory, images/permissions, policies, shipping/tax configuration, merchant onboarding,
email delivery, payment reconciliation, fraud screening, object storage, monitoring,
WAF/bot defense, load testing under realistic workloads, backups and restore drills.
The admin interface supports product creation, product editing and order-status transitions. Some schemas (discount codes, reviews,
support tickets) are present for future features but are not exposed as finished workflows.

Catalog browsing uses server-side pagination (24 items at a time), basic category, search,
price and sorting filters. For very large catalogs, add a dedicated search index with facets,
stronger inventory-aware search, and catalog caching beyond the initial implementation.
PC Builder checks common socket, DDR and PSU constraints, not the full compatibility matrix.
Do not import real customer PII into demo data. Order requests always look up real DB prices.

## Scaling blueprint

- **CDN/WAF** for cacheable assets and verified product content, DDoS and bot protection.
- **Stateless Next.js replicas** on managed autoscaling compute behind a load balancer.
- **Managed PostgreSQL** with connection pooling, PITR backups and measured read scaling.
- **Redis/shared cache** for catalog reads, distributed rate limiting, sessions if needed,
  and cache coordination in multi-instance deployments.
- **Workers/queue** for email, images, webhooks, stock expiration and search indexing.
- **Object storage/CDN** for licensed product photos, not local filesystem uploads.
- **Payment gateway callbacks** validated against provider server, idempotent DB transitions.
- **Load tests** with realistic catalog sizes, checkout concurrency and burst profiles;
  monitor p95/p99 latency, errors, saturation, lock contention, stock correctness.
- **Multi-region** requires careful consistency choices for ordering/inventory, and is a
  later infrastructure decision. There is no system with infinite capacity or guaranteed
  Facebook/YouTube throughput merely because an app uses Next.js.

See `docs/LAUNCH_GATE.md` for prelaunch gates and `docs/SCALING.md` for growth tiers.

## Verification commands

```powershell
cd G:\bird-electronics
npm.cmd run test:unit
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run dev
```

`test:smoke` measures the local health endpoint only, not Facebook-scale throughput.
