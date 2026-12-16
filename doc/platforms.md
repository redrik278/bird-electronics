# Platforms

The public deployment uses three hosts. Each one runs one part of the system from `architecture.md`.

| Part | Platform | Plan |
|---|---|---|
| Storefront (`frontend/`) | Vercel | Free |
| API (`backend/`) | Northflank | Sandbox (free, card required) |
| Database | Neon PostgreSQL | Free |
| Product photos | Neon Object Storage | Same Neon project |

## Storefront on Vercel

Vercel builds and serves the Next.js app. The Vercel project root is `frontend/`.

The storefront's public environment holds the API origin, `NEXT_PUBLIC_API_URL`. It does not hold `DATABASE_URL` or payment store passwords. Customers and staff reach the shop on the Vercel URL. Their browsers then call the API on the Northflank URL.

## API on Northflank

Northflank runs the FastAPI container from `backend/Dockerfile`. The service stays awake. Checkout, admin, account, and payment callbacks use that one HTTPS origin.

Create the Northflank project in **Asia Southeast** so the container sits in the same region as the Neon database. Use one service, the `nf-compute-50` size (0.5 vCPU, 1 GB). That is about $12 of the Sandbox's $20 monthly credit. Do not add a Northflank database. The API keeps using the existing Neon database `bird`.

Build settings:

| Setting | Value |
|---|---|
| Build context | `backend` |
| Dockerfile | `backend/Dockerfile` |
| Internal port | `8000` (or the `PORT` Northflank injects) |
| Health check | `GET /health` |

Secrets live in the Northflank service environment, not in the Vercel project and not in the repository: `DATABASE_URL` (the Neon pooled URL, `postgresql+psycopg://`), `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS`, the two shipping fees, and the Neon object-storage keys when photo upload is on. Set `APP_ENV=production` and `PUBLIC_API_URL` to the Northflank HTTPS address.

The process keeps a pool of 5 connections, plus 2 overflow, through Neon's pooled host. Neon free compute can still sleep when idle, so the first query after a quiet period may be slow.

## Database on Neon

Neon hosts the PostgreSQL database. The API is the only application that connects to it.

The free tier suspends idle compute and resumes it on the next query. Schema changes are applied from the notes and migrations that will be kept in `doc/schema/`.

## How the three are wired

```text
Browser  ->  Vercel (Next.js)  ->  Northflank (FastAPI)  ->  Neon (PostgreSQL)
```

Local development follows the same split: the Next.js dev server in `frontend/`, the FastAPI app in `backend/`, and a Neon database URL in the API environment when you are not using the local Docker database.

## First deployment boundary

The storefront deploys from the `frontend` directory on Vercel. The API uploads images to the public Neon Object Storage bucket `assets`, and the storefront displays those HTTPS addresses. Domain, email, and a production payment merchant are later steps. Online card payment stays off until the SSLCOMMERZ sandbox has been checked against the API callback URL.
