# Platforms

Production is two Vercel projects and one Neon project.

| Part | Platform | Address |
|---|---|---|
| Storefront (`frontend/`) | Vercel, Hobby, Next.js | https://www.birdelectronicsbd.com |
| API (`backend/`) | Vercel, Hobby, FastAPI | https://bird-electronics-api.vercel.app |
| Database | Neon PostgreSQL, free | Neon project `bird-electronics-prod` |
| Images | Neon Object Storage, public bucket `assets` | Served from the Neon storage host |

Both Vercel projects belong to the `bird-electronics` team. They deploy from `main` of https://github.com/redrik278/bird-electronics. Other branches get preview deployments. Vercel can save that connection only after the repository author installs the Vercel GitHub app on the `redrik278` account and allows this repository. Until that approval, the projects are not attached to a Git repository, so a push does not deploy.

## Storefront

| Setting | Value |
|---|---|
| Project | `bird-electronics` |
| Root directory | `frontend` |
| Framework | Next.js |
| Production branch | `main` |
| Files outside the root | Excluded |

Public environment variables, set for Production, Preview, and Development:

| Name | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://bird-electronics-api.vercel.app` |
| `API_URL` | Same origin, used by the Next.js rewrite |
| `NEXT_PUBLIC_SITE_URL` | `https://www.birdelectronicsbd.com` |
| `NEXT_PUBLIC_SHIPPING_DHAKA_BDT` | `80` |
| `NEXT_PUBLIC_SHIPPING_OUTSIDE_BDT` | `150` |
| `NEXT_PUBLIC_ASSET_BASE_URL` | Public `assets` bucket URL |

The storefront does not receive `DATABASE_URL`, the JWT secret, or the storage keys. Product and room images are plain image URLs on Neon, so they do not use Vercel image optimization.

## API

| Setting | Value |
|---|---|
| Project | `bird-electronics-api` |
| Root directory | `backend` |
| Framework | FastAPI |
| Production branch | `main` |
| Files outside the root | Excluded |
| Health | `GET /health` |
| Database check | `GET /ready` |

Vercel runs `app` from `backend/app/main.py` as one Python function. It is not an always-on container. The function reads its settings from the project environment.

Secrets stay in the Vercel environment, not in the storefront project: `DATABASE_URL` (Neon pooled URL, `postgresql+psycopg://`), `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS`, and the `AWS_*` storage values. Also set `APP_ENV=production`, `PUBLIC_API_URL=https://bird-electronics-api.vercel.app`, `SHIPPING_DHAKA_BDT=80`, `SHIPPING_OUTSIDE_BDT=150`, `DB_POOL_SIZE=1`, and `DB_MAX_OVERFLOW=0`.

`CORS_ORIGINS` includes `https://www.birdelectronicsbd.com`, `https://bird-electronics.vercel.app`, and the local Next.js origins. The apex name redirects to `www`. Photo uploads accept JPEG, PNG, and WebP up to 4 MB, which fits the Hobby request-body limit. The API writes the object; the browser only displays `publicUrl`.

## Database and images on Neon

Neon hosts PostgreSQL. Only the API connects to it. Idle compute sleeps and wakes on the next query. The API uses the pooled connection string and, on Vercel, one connection plus no overflow.

The public bucket `assets` holds storefront images and product photos. The private bucket `uploads` is separate and is not used by the shop.

## How a request moves

```text
Browser  ->  Vercel (Next.js)  ->  Vercel (FastAPI)  ->  Neon (PostgreSQL)
                                      |
                                      +->  Neon Object Storage (assets)
```

Local development uses the same split: Next.js on port 3000, FastAPI on port 8000, and PostgreSQL in Docker on port 6432 when `DATABASE_URL` points at the local database.

## Still later

A custom domain, email, and a production SSLCOMMERZ merchant are not part of this deployment. Card payment stays off until the merchant credentials and the API callback URL have been checked.
