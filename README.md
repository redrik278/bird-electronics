# Bird Electronics

Home-appliance store for Bangladesh. The storefront and the API deploy separately. Only the API talks to the database.

## Layout

| Path | Role | Host |
|---|---|---|
| `frontend/` | Next.js storefront | https://www.birdelectronicsbd.com |
| `backend/` | FastAPI API | https://bird-electronics-api.vercel.app |
| `doc/` | Architecture, standards, schema, and platform notes | — |

PostgreSQL and the public image bucket `assets` are on Neon. Project settings, environment names, and the Git branch that deploys production are in `doc/platforms.md`.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. Set `NEXT_PUBLIC_API_URL` to the API.

## Backend

The FastAPI service is in `backend/`. Local PostgreSQL listens on port 6432. Swagger is at http://localhost:8000/docs after `uvicorn` is running. See `backend/README.md`.

## Documentation

- `doc/architecture.md` describes how the storefront, API, and database work together.
- `doc/platforms.md` records the live Vercel and Neon setup.
- `doc/principle/`, `doc/standard/`, `doc/security/`, `doc/schema/`, `doc/test/`, `doc/api/`, and `doc/operations/` hold the backend rules.
