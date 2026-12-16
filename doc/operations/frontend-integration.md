# Frontend integration

The storefront keeps its pages. Sellable data and customer actions go to the FastAPI service.

## Dev environment

| Process | Address |
|---|---|
| Next.js | http://localhost:3000 |
| FastAPI | http://127.0.0.1:8000 |
| PostgreSQL | localhost:6432 |

`frontend/.env.local` sets `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000` and the Dhaka / outside delivery fees. The browser stores the access and refresh tokens from login and sends `Authorization: Bearer` on later calls. Cookies are not shared across ports, so the token is the dev session.

Local admin, created by `backend/scripts/seed_dev.py`: `dev-admin@bird.test` / `correct-horse-battery`.

## Production

| App | Address |
|---|---|
| Storefront | https://www.birdelectronicsbd.com |
| API | https://bird-electronics-api.vercel.app |

When `NEXT_PUBLIC_API_URL` is set, catalog, sign-in, registration, account, checkout, and admin screens call that API. An empty API URL keeps the local research catalog for browsing only. Those rows are not sellable.

## Photo upload

The API uploads product photos to the public Neon Object Storage bucket `assets` and returns an HTTPS address. The storefront displays that address and does not upload the file itself.

## Removed from the storefront

The Next.js API routes, Netlify Blobs, and the versioned checkout and admin screens are gone. Catalog, account, checkout, products, orders, payments, customers, media, site settings, and reports call FastAPI.

## Check

Sign in, open the shop, add a seeded product, place a cash-on-delivery order, and see it under the account page.
