# Bird Electronics

Home-appliance store for Bangladesh. This repository is split so the storefront, the API, and the notes can be deployed separately.

## Layout

| Path | Role | Target host |
|---|---|---|
| `frontend/` | Next.js storefront | Vercel free plan |
| `backend/` | FastAPI API | Cloudflare Workers free plan |
| `doc/` | Architecture, platforms, and notes still to be written | — |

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

The FastAPI service is not implemented yet. See `backend/README.md`.

## Documentation

- `doc/architecture.md` describes how the storefront, API, and database work together.
- `doc/platforms.md` records the first deployment: Vercel, Cloudflare Workers, and Neon.
- `doc/principle/`, `doc/standard/`, `doc/test/`, `doc/schema/`, `doc/api/`, `doc/security/`, and `doc/operations/` are reserved for notes still to be written.
