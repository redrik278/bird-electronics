# Bird Electronics v15 — Safe all-in-one Commerce Operations Release

This release adds five production-operational foundations to your existing Next.js 16 storefront **in one installation**: catalog audit/merchant approval; PostgreSQL transactions and CLI operations; guarded COD/SSLCommerz checkout and shipping; security/testing; and deployment templates/readiness reporting.

**Do not mistake successful installation for live commerce approval.** The original catalog remains research-only until a merchant confirms each actual SKU, price, image rights, warranty and stock. All new order/payment flags are disabled by default. The old website and checkout are not replaced because the exact existing source is unavailable in this chat.

## Installation

Run from Windows PowerShell 5.1:

```powershell
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File "<extracted>\bird-v15\APPLY_BIRD_V15.ps1" -ProjectPath "G:\bird-electronics"
```

The installer requires the existing `.git`, Next.js 16, `postgres` dependency, and active node_modules. It verifies every included file's SHA256, backs up any existing v15-owned files, copies only additive paths, then runs unit tests, structural checks, existing lint/typecheck/build, catalog audit (read-only), and a readiness report. On failure it rolls back its file changes. It never automatically writes `.env.local`, deploys, migrates or changes inventory or the old checkout.

## Daily operator commands

```powershell
cd G:\bird-electronics
node scripts/v15/catalog.mjs audit
node scripts/v15/readiness.mjs
node --test tests/v15-rules.test.mjs
# After PostgreSQL is backed up and authorized:
node scripts/v15/migrate.mjs --yes
node scripts/v15/catalog.mjs import --yes
node scripts/v15/manage.mjs list-products
node scripts/v15/manage.mjs list-orders
node scripts/v15/expire-orders.mjs
```

See `docs/PRODUCTION-OPERATIONS.md` for approval workflow, gateway sandbox configuration, shipping, readiness and deployment steps. Run `node scripts/v15/smoke.mjs http://127.0.0.1:3000` with a Next dev server already running.
