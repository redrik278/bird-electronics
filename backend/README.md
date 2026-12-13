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

## Product photos on Cloudflare R2

Admin photo upload creates a short-lived PUT URL. The browser sends the file to R2, then the API stores the public HTTPS address on the product. Set these in `.env` and on the API host:

```
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=bird-photos
R2_PUBLIC_BASE_URL=https://media.example.com
```

`R2_PUBLIC_BASE_URL` is the bucket's public address (an `r2.dev` URL or a custom domain). On the bucket, allow `PUT` from the storefront origins (`http://localhost:3000`, `http://127.0.0.1:3000`, and the Vercel URL) and allow the `Content-Type` header. The free allowance is Standard storage: 10 GB, 1 million writes, and 10 million reads each month. Egress is free. Usage past that allowance is billed.

## Rules

The standards for this code are in `doc/principle`, `doc/standard`, `doc/security`, `doc/schema`, `doc/api`, `doc/test`, and `doc/operations`.
