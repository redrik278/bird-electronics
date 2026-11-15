# Bird Electronics — Bangladesh Mass Catalog v7

This adds a **scalable market research import pipeline** to the home-appliance storefront.

## Scope

- 34 home electronics categories (TVs including Konka/TCL/Hisense/Xiaomi, air conditioners, washers, geysers, fridges and kitchen appliances, fans, etc.)
- 21 configured Bangladesh public retailer/manufacturer domains
- Source discovery via robots.txt, XML sitemap indexes and category listing links
- Extraction of **only publicly available product schema metadata** and price observations, when published
- Deduplication by brand + manufacturer/model designation
- Model-level source URLs and image references, with image rights unverified
- Back-pressure (1.25 seconds minimum per host), transparent user agent, bounded crawl, resumable state
- Research-only storefront: no invented Bird Electronics stock/price; inventory remains a separate system

## Local use (PowerShell)

After installing release into `G:\bird-electronics`:

```powershell
cd G:\bird-electronics
.\RUN_CATALOG_UPDATE.ps1 -MaxPages 5000 -MaxModels 25000
npm.cmd run dev
```

When interrupted: `./RUN_CATALOG_UPDATE.ps1 -Resume -MaxPages 5000`. The collector saves every 25 pages. For a fresh scan, omit `-Resume`.

To restrict to a few domains for testing:

```powershell
.\RUN_CATALOG_UPDATE.ps1 -Sources "startech,konka,vision" -MaxPages 100
```

Output remains within `research/catalog/`:

- `discovered-products.json` — source-linked, deduplicated research products (not sellable)
- `catalog-observations.csv` — human-auditable model + source export
- `catalog-report.json` — per-source results, errors and remaining queue
- `crawl-state.json` — resume state

If a site disallows crawling, the collector skips it. It does not evade CAPTCHAs or access controls. Site publication changes can cause incomplete extraction. Avoid running repeated high-volume scans; negotiate distributor feeds for routine updates. Supplier feeds should take precedence.

## Large-scale production

`database/004_research_candidates.sql` creates a dedicated PostgreSQL staging table with indexes. After database setup and migration, run `node --env-file-if-exists=.env.local scripts/import-market-candidates.mjs`. This **does not publish** products, set a stock quantity, or price products for sale. Production storefront should be switched to paginated PostgreSQL queries once model counts increase, rather than reading local JSON on each server instance.

## Legal/data quality gates

Product images from other retailers are third-party references, not Bird Electronics licensed assets. Replace them with manufacturer/distributor-approved images. A visible source reference price is not the Bird Electronics selling price, and being listed on a competitor's website does not imply your company stocks or is authorised to distribute it. 'Every model available in Bangladesh' cannot be proved from public retailer catalogues: many are offline, importer-only or unpublished. The crawler reports observed, attributable records instead.
