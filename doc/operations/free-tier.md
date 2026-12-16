# Free-tier runtime

Production hosts are in `doc/platforms.md`. This note is the rule that keeps about 1,000 shoppers a day inside the Hobby and Neon free allowances.

## Budgets

| Plan | Limit this design respects |
|---|---|
| Vercel Hobby | Shared by the storefront and the API: about 1,000,000 function invocations and 4 CPU hours a month, a 300 second function limit, and a 4.5 MB request body. Going past a Hobby limit pauses that feature until the period resets. |
| Neon free | Compute sleeps when idle, and the connection cap is small. Production uses the pooled URL with `DB_POOL_SIZE=1` and `DB_MAX_OVERFLOW=0`. |
| Local Docker | PostgreSQL 16 on port **6432**, databases `bird` and `bird_test`. The local API keeps a pool of 5. |

One thousand users are a daily audience, not one thousand simultaneous checkouts. Checkout and payment updates stay transactional and uncached. Catalog reads are indexed, paged (24 rows, 60 maximum), and cached for 30 seconds. Product and category images stay on Neon Object Storage as ordinary image URLs, so they do not use the Hobby image-optimization quota.

## Why this FastAPI shape

- **JWT access tokens** so a catalog view does not query `users` on every page.
- **Refresh tokens in PostgreSQL** so logout still works after the function shuts down.
- **A pool of 1 on Vercel** so a function instance does not open a Neon connection per request. Local Docker uses 5.
- **Integer taka and partial indexes** so catalog queries stay short.
- **Photo uploads capped at 4 MB** so a multipart upload fits the Hobby request body.
- **No research-catalog import on the request path.** The API only reads sellable rows.

## Local run

```powershell
cd backend
docker compose up -d
copy .env.example .env
uv run uvicorn app.main:app --reload --port 8000
```

Swagger: http://localhost:8000/docs

Point `DATABASE_URL` at the Neon pooled connection string when the API should use the shared `bird` database instead of local Docker.
