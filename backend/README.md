# Backend

FastAPI service for Bird Electronics.

- **Local API:** [http://localhost:8000/docs](http://localhost:8000/docs) (Swagger) and `/redoc`
- **Local database:** PostgreSQL 16 in Docker, published on port **6432**
- **Production target:** Northflank Sandbox, Neon PostgreSQL free tier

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

The process keeps a pool of 5 connections. Point `DATABASE_URL` at the Neon pooled connection string (`postgresql+psycopg://`) when this API should use the shared `bird` database.

## Northflank

`Dockerfile` builds this service. In the Northflank project (region **Asia Southeast**):

| Setting | Value |
|---|---|
| Build context | `backend` |
| Dockerfile | `Dockerfile` |
| Compute | `nf-compute-50` (0.5 vCPU, 1 GB) |
| Port | `8000` |
| Health check | `GET /health` |

Set these in the service environment, not in git: `APP_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS` (the Vercel origin, and localhost while developing), `SHIPPING_DHAKA_BDT`, `SHIPPING_OUTSIDE_BDT`, `PUBLIC_API_URL`, and the `AWS_*` object-storage values when photo upload is on. After the service has a public URL, set the storefront `NEXT_PUBLIC_API_URL` to that address with no trailing slash.

Do not create a Northflank Postgres addon. The database stays on Neon.

## Product photos

The API uploads product photos and storefront images into the public Neon Object Storage bucket `assets`. The storefront only displays the returned HTTPS address. The storage key lives in the API environment.

## Rules

The standards for this code are in `doc/principle`, `doc/standard`, `doc/security`, `doc/schema`, `doc/api`, `doc/test`, and `doc/operations`.
