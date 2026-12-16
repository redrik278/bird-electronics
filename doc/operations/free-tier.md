# Free-tier runtime

Initial production targets are in `doc/platforms.md`. This note is the backend rule that keeps about 1,000 shoppers inside those plans.

## Budgets

| Plan | Limit this design respects |
|---|---|
| Northflank Sandbox | One always-on container, 0.5 vCPU and 1 GB, inside the $20 monthly credit. A payment card is required. Outbound traffic is billed past the credit. |
| Neon free | Small compute that sleeps when idle, and a low connection cap. The API uses the pooled connection string and a pool of 5. |
| Local Docker | PostgreSQL 16 published on port **6432**, databases `bird` and `bird_test`. Pool size 5. |

One thousand users are a daily audience, not one thousand simultaneous checkouts. The expensive calls are checkout and payment updates. Those stay transactional and uncached. The common calls are catalog reads. Those are indexed, paged (24 rows, 60 maximum), and cached.

## Why this FastAPI shape

- **JWT access tokens** so a catalog view does not query `users` on every page.
- **Refresh tokens in PostgreSQL** so logout still works after the process restarts.
- **A pool of 5** so one container does not open a Neon connection per request.
- **Integer taka and partial indexes** so catalog queries stay short.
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
