# Bird Electronics - fixed v4

Resolves the `TS2304: Cannot find name CategorySlug` error in `src/lib/catalog.ts` from Fixed v3. This revision imports both `Product` and `CategorySlug` types from `catalog-shared.ts`. The prior v3 browser/server boundary correction remains intact.

Run the bundled installer from inside the existing `G:\bird-electronics` project using Windows PowerShell 5.1, with the development server stopped. The installer backs up current source files, installs dependencies, runs smoke tests, ESLint, TypeScript and `next build`, and restores source files if a check fails.

The archive was statically checked offline but **full production compilation has not been verified in the authoring environment**. Do not deploy to production without running the installer checks, auditing npm dependencies, configuring PostgreSQL and merchant credentials, and testing customer flows.
