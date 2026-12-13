# Bird Electronics — Bangladesh home appliance research catalog

Prepared 2026-11-11 for development preview. Includes 118 market listing candidates across 13 categories, 28 brands, and third-party product photography links for 108 listings where available. This is **not** a comprehensive inventory of every SKU sold in Bangladesh. The Bangladesh market changes daily; verification and retailer availability vary.

## Files
- `bangladesh_appliance_catalog_2026-11-11.csv`: full individual model titles, source URLs, market price observations and research image URL.
- `src/data/researched-products.json`: website catalog, `stock: 0`, `price: 0`, `catalogStatus: research`.
- `CATEGORY_COUNTS.json`: distribution across categories.

## Source provenance
Sources include publicly accessible product detail pages at `https://www.startech.com.bd/`, Bangladesh Konka distributor listings at `https://shamimelectronics.com.bd/` and an LG Bangladesh manufacturer product page at `https://www.lg.com/bd/`. **These are third-party sellers/manufacturers, not Bird Electronics suppliers.** Every researched item has its source URL. Some exact titles, versions and images should be double-checked against brand official brochures before a sales listing is activated. When source titles disagree on specs, treat specs as unresolved. Retailer prices are historical observations, not Bird Electronics selling prices or current guaranteed offers.

## Image policy
The research catalog *references* publicly accessible image URLs; image bytes are not distributed in this ZIP. **Display for private prototype/testing only unless you have permission from rights holders**. Images may break due to hotlink blocking or removal. For public storefront publishing, obtain authorized high-resolution brand/distributor photos, replace the image URLs or upload image assets to licensed storage, and attach proof of image usage rights to your CMS records. Placeholder category icons appear automatically when links fail. Do not pretend these images are owned by Bird Electronics.

## Operational safeguards
Research SKUs have Bird price 0 and Bird stock 0, and cannot be added to cart. The optional `npm.cmd run catalog:import-research` command inserts unpublished candidates into a configured PostgreSQL database without activating them or creating stock. To create actual products for sale, verify model, price, warranty, source, authorized image and real stock, then set a positive selling price and activate from the admin interface. The `db:init` command should only be used against your own development database after backup.

## Updates and completeness
This is a curated *starter market index*, not a scraper of all Bangladesh retail inventory. Build a scheduled, permission-compliant importer with duplicate SKU reconciliation, brand/model matching, source timestamps and human approval before activating commercial records. Never auto-publish competitor pricing or listings as Bird prices.
