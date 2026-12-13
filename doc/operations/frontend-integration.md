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

## This pass

1. Server catalog (`listProducts`, `getProduct`, brand list) reads `/api/products` when the API URL is set.
2. Shop filters, sign-in, registration, account, logout, checkout, the legacy admin console, site text, and media URL updates call the API.
3. `/checkout` uses that API instead of the older v15 checkout while the API URL is set.

## Photo upload

Admins request `POST /api/admin/media/uploads`, then the browser PUTs the file to Cloudflare R2. The returned HTTPS address is saved with the existing media update.

## Removed from the storefront

The Next.js API routes, Netlify Blobs, and the versioned checkout and admin screens are gone. Catalog, account, checkout, products, orders, payments, customers, media, site settings, and reports call FastAPI.

## Check

Sign in, open the shop, add a seeded product, place a cash-on-delivery order, and see it under the account page.
