# Bird Electronics

Home-appliance store for Bangladesh. This repository is split so the storefront, the API, and the notes can be deployed separately.

## Layout

| Path | Role | Target host |
|---|---|---|
| `frontend/` | Next.js storefront | Vercel free plan |
| `backend/` | FastAPI API | Cloudflare Workers free plan |
| `doc/` | Architecture, standards, schema, and platform notes | — |

The database is PostgreSQL on the Neon free tier. The API will own accounts, catalog writes, orders, and payments. The storefront will call that API.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

The current checkout still serves catalog pages from the Next.js app, including the API routes that will move into `backend/`.

## Backend

The FastAPI service is in `backend/`. Local PostgreSQL listens on port 6432. Swagger is at http://localhost:8000/docs after `uvicorn` is running. See `backend/README.md`.

## Documentation

- `doc/architecture.md` describes how the storefront, API, and database work together.
- `doc/platforms.md` records the first deployment: Vercel, Cloudflare Workers, and Neon.
- `doc/principle/`, `doc/standard/`, `doc/security/`, `doc/schema/`, `doc/test/`, `doc/api/`, and `doc/operations/` hold the backend rules.
