# Bird Electronics Mass Catalog v8 — integration corrections

## Corrected

1. `src/app/category/[slug]/page.tsx`: destructure Next.js `searchParams` in the page component props before accessing it.
2. `src/lib/catalog-shared.ts`: normalize optional JSON specification properties to a real `Record<string,string>`; remove `undefined` values rather than asserting a possibly incompatible union.
3. Remove three unused imports reported by ESLint in v7.
4. Add offline regression checks to `scripts/selftest.mjs` for both failures.

## Install safety

Run the included `INSTALL_BIRD_ELECTRONICS.ps1` through PowerShell. The existing `.git` and `.env.local` remain unchanged. The installer makes timestamped file backups, validates content checksums, and attempts to roll back files if TypeScript, lint, or Next.js build fails. `npm install` changes `node_modules` and may require `npm ci` after failure.

## Validation limitations

The release was checked offline for syntax, imports, catalog integrity and regression cases. Full Next.js production build cannot be tested in the package-building environment without the matching npm dependency tree; it must complete on the user's Windows PC before installation is considered successful.

The collector is **not** an exhaustive list of all appliance models available in Bangladesh. Public catalog research entries remain non-purchasable until Bird Electronics sets verified stock, price, warranty and image permissions.
