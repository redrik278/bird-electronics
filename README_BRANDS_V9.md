# Bird Electronics — Official Brand & Bilingual Release v9

## Scope

- 181 sourced research seed entries, including all **29 explicitly requested Haier models**
  (9 water heaters, 20 televisions) with model-matched remote image references and
  market prices attributed to source pages. Two TV prices come from third-party
  retailer observations and are NOT described as manufacturer prices.
- 25 individually researched Walton fridge/freezer variants in addition to two
  previously gathered Walton models. This is **not yet all Walton refrigerators**.
- 16 VISION samples and 12 Hisense samples from Bangladesh listings.
  The sync includes an 'Other Home Electronics' category for VISION's
  household/lifestyle offerings not fitting existing appliance categories. These are
  not comprehensive; use the official brand sync to expand the local research index.
- Singer and RANGS-branded products are excluded from seed data,
  harvested results, public live catalog queries, product details and admin
  creation/editing. Existing database rows are not deleted and order records
  remain intact. Optional SQL can deactivate excluded-brand rows after review.
- Source-linked item price means **observed market/reference price**, not Bird
  Electronics retail price. Every research entry is inactive for checkout, stock
  = 0, Bird selling price = 0.
- Product photos are linked to sources for *research previews*. They are not
  licensed assets of Bird Electronics. Get manufacturer/supplier permission
  and approved assets before public commercial use.

## Bilingual / theme options

- Header toolbar toggles Bangla/English and light/dark. The choice is stored
  in the visitor's browser after hydration. Product model identifiers remain
  unchanged across languages. Translated navigation, catalog labels, prices,
  categories, and primary shopper messages are supplied. Additional translation
  QA is needed for all checkout, policy and technical content before a fully
  localized production release.

## Expand official manufacturer catalog

Requires Python 3.10+ on Windows and network access. Does not require Docker.
The crawler honors robots.txt and rate limits, and reports inaccessible pages.
All artifacts stay under G:\bird-electronics\research\catalog.

```powershell
cd G:\bird-electronics
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\RUN_OFFICIAL_BRAND_SYNC.ps1 `
   -ProjectPath G:\bird-electronics `
   -Brands 'walton,vision,haier,hisense' -MaxPages 1200
```

For an interrupted scan, add `-Resume`. Inspect
`research/catalog/official-sync-report.json` for actual counts and source
errors. The official catalog changes regularly, so completeness is not
guaranteed even after a scan. Verify and license source content.

## Safeguards / validation

- The release installer preserves .git and .env.local, checks package hashes,
  backs up overwritten files, and runs unit checks, catalog audit, lint,
  typecheck and Next.js production build. It rolls back source files on error.
- `node scripts/selftest.mjs` and `node scripts/audit-research-catalog.mjs`
- `python scripts/test_official_sync.py` tests source parsers with fixtures.
- No database migrations run automatically during website installation.
- The project's own application database is separate from public research data.

## Important limitations

This release is not proof of nationwide completeness, live stock availability,
payment readiness, security certification, image rights, or unlimited traffic.
Those require supplier access, production infrastructure, ongoing data
validation and load testing.
