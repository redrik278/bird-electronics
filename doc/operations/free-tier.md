# Free-tier runtime

Initial production targets are in `doc/platforms.md`. This note is the backend rule that keeps about 1,000 shoppers inside the free plans.

## Budgets

| Plan | Limit this design respects |
|---|---|
| Cloudflare Workers free | 100,000 requests per day. Catalog responses are cached for 30 seconds so browsing does not spend a request on every repeat view at the edge. |
| Neon free | Small compute that sleeps when idle, and a low connection cap. Production sets `APP_RUNTIME=workers`, which uses a null connection pool. |
| Local Docker | PostgreSQL 16 published on port **6432**, databases `bird` and `bird_test`. Pool size 5. |

One thousand users are a daily audience, not one thousand simultaneous checkouts. The expensive calls are checkout and payment updates. Those stay transactional and uncached. The common calls are catalog reads. Those are indexed, paged (24 rows, 60 maximum), and cached.

## Why this FastAPI shape

- **JWT access tokens** so a Worker does not query `users` on every page view.
- **Refresh tokens in PostgreSQL** so logout still works when the next request hits a different isolate.
- **Null pool in production** so 1,000 shoppers do not leave thousands of idle Neon sessions open.
- **Integer taka and partial indexes** so catalog queries stay inside a short Worker invocation.
- **No research-catalog import on the request path.** The API only reads sellable rows.

## Local run

```powershell
cd backend
docker compose up -d
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Swagger: http://localhost:8000/docs

`APP_RUNTIME=local` is the development default. Set `APP_RUNTIME=workers` only for the Neon deployment, and point `DATABASE_URL` at the Neon pooled connection string.
