# Backend

FastAPI service for Bird Electronics.

- **Local API:** [http://localhost:8000/docs](http://localhost:8000/docs) (Swagger) and `/redoc`
- **Local database:** PostgreSQL 16 in Docker, published on port **6432**
- **Production target:** Cloudflare Workers free plan, Neon PostgreSQL free tier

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

`APP_RUNTIME=local` keeps a pool of 5 connections. `APP_RUNTIME=workers` switches to a null pool so idle isolates do not hold Neon connections. Use the Neon pooled connection string in that mode.

## Product photos

The API uploads product photos and storefront images into the public Neon Object Storage bucket `assets`. The storefront only displays the returned HTTPS address. The storage key lives in the API environment.

## Rules

The standards for this code are in `doc/principle`, `doc/standard`, `doc/security`, `doc/schema`, `doc/api`, `doc/test`, and `doc/operations`.
