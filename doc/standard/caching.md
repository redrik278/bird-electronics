# Caching

The free Cloudflare Workers plan is 100,000 requests per day. One thousand shoppers fit when catalog reads are cached and checkout is not.

## What is cached

| Data | TTL | Who can see it |
|---|---|---|
| `GET /api/categories` | 30 seconds | public |
| `GET /api/products` | 30 seconds | public |
| `GET /api/products/brands` | 30 seconds | public |
| `GET /api/products/{slug}` | 30 seconds | public |

The response header is `Cache-Control: public, s-maxage=30, stale-while-revalidate=90`, the same window the storefront already uses. The process also keeps a `MemoryCache` for the same keys so a warm Worker isolate does not repeat the query.

## What is never cached

- Login, register, refresh, logout, and `/api/auth/me`
- Orders, checkout, and payment callbacks
- Every `/api/admin` route
- `/ready`

Those responses send `Cache-Control: no-store`.

## Invalidation

Any admin write that changes a product, its photo, or site settings calls `MemoryCache.invalidate("catalog:")`. The edge copy expires on its own within 30 seconds. That delay is acceptable for a catalog. It is not acceptable for stock sold at checkout: checkout always reads the row with `FOR UPDATE` and ignores the cache.

## Rules

- Cache keys include every query parameter that changes the body (page, limit, category, brand, price, sort, search).
- Do not cache a response that depended on the caller’s identity.
- Do not put passwords, tokens, or order payloads in the cache.
- The in-process cache is an optimization. PostgreSQL remains the source of truth after the TTL.
