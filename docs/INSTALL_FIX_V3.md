# Bird Electronics v3 — Corrected server/client module boundary

The v2 package passed offline unit tests, ESLint and TypeScript, but the
Next.js 16.4.6 production build failed because Client Components imported
runtime values from `@/lib/catalog` and the catalog imported the Node-only
PostgreSQL driver. Turbopack then attempted to bundle `postgres` and built-in
Node modules `fs`, `net`, `tls`, and `diagnostics_channel` into the browser.

**Fix:** `src/lib/catalog-shared.ts` exports pure catalog types, category
metadata, illustrative demo products, and currency formatting without any
database dependency. All Client Components import their shared values and
types from that module. `src/lib/catalog.ts` remains the server data layer
and is imported only by Server Components and Route Handlers. The unit smoke
test now checks the Client Component import boundary.

Installation instructions:
1. Stop `npm run dev` and any active build; keep `.git` and `.env.local`.
2. Extract the ZIP into a NEW timestamped folder within
   `G:\bird-electronics\.bird-release-staging`.
3. Run `INSTALL_BIRD_ELECTRONICS.ps1 -ProjectPath 'G:\bird-electronics'`.
4. The installer backs up overwritten files and runs tests, lint, typecheck,
   and `next build`. On failure it attempts source rollback.
5. Start with `cd G:\bird-electronics; npm.cmd run dev` only after success.

No live PostgreSQL service or payment merchant credentials are supplied.
Preview product information is demonstrative, not real inventory. This package
is not yet production-certified for traffic, security, or payment processing.
