# Backend

FastAPI service for Bird Electronics.

- **Local API:** [http://localhost:8000/docs](http://localhost:8000/docs) (Swagger) and `/redoc`
- **Local database:** PostgreSQL 16 in Docker, published on port **6432**
- **Production:** https://bird-electronics-api.vercel.app on Vercel, with Neon PostgreSQL

Accounts, sellable catalog, stock, orders, and payments live here. The researched market catalog stays in the Next.js app and is not sellable.

## Run

```powershell
cd backend
uv sync --python 3.14 --group dev
docker compose up -d
copy .env.example .env
uv run --python 3.14 uvicorn app.main:app --reload --port 8000
```

The app database is `bird`. Tests use `bird_test` on the same server:

```powershell
uv run --python 3.14 pytest
```

Locally the process keeps a pool of 5 connections. On Vercel the pool is 1. Point `DATABASE_URL` at the Neon pooled connection string (`postgresql+psycopg://`) when this API should use the shared `bird` database.

## Vercel

The Vercel project is `bird-electronics-api`. Its root directory is `backend`, the framework is FastAPI, and production deploys from `main`. Vercel runs the `app` object in `app/main.py`. Health is `GET /health`.

Set these in the Vercel project environment, not in the storefront: `APP_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS` (the storefront origin, and localhost while developing), `SHIPPING_DHAKA_BDT`, `SHIPPING_OUTSIDE_BDT`, `PUBLIC_API_URL`, `DB_POOL_SIZE=1`, `DB_MAX_OVERFLOW=0`, and the `AWS_*` object-storage values. The storefront `NEXT_PUBLIC_API_URL` is `https://bird-electronics-api.vercel.app`.

The database stays on Neon. There is no separate database service on Vercel.

## Product photos

The API uploads product photos and storefront images into the public Neon Object Storage bucket `assets`. The storefront only displays the returned HTTPS address. The storage key lives in the API environment.

## Rules

The standards for this code are in `doc/principle`, `doc/standard`, `doc/security`, `doc/schema`, `doc/api`, `doc/test`, and `doc/operations`.
