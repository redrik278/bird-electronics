# Platforms

The first public deployment uses three free tiers. Each service hosts one part of the system from `architecture.md`.

| Part | Platform | Plan |
|---|---|---|
| Storefront (`frontend/`) | Vercel | Free |
| API (`backend/`) | Cloudflare Workers | Free |
| Database | Neon PostgreSQL | Free |
| Product photos | Neon Object Storage | Same Neon project |

## Storefront on Vercel

Vercel builds and serves the Next.js app. The Vercel project root is `frontend/`.

The storefront's public environment holds the API origin, for example `NEXT_PUBLIC_API_URL`. It does not hold `DATABASE_URL` or payment store passwords. Customers and staff reach the shop on the Vercel URL. Their browsers then call the API on the Workers URL.

## API on Cloudflare Workers

Cloudflare Workers serves the FastAPI app on one HTTPS origin. Checkout, admin, account, and payment callbacks use that origin.

A Worker handles one request and then stops. It does not keep a long-lived PostgreSQL pool. Each request uses a short connection to Neon, through Neon's serverless driver or Cloudflare Hyperdrive, and releases it before the response returns.

Payment and database secrets live in the Worker's environment, not in the Vercel project and not in the repository.

## Database on Neon

Neon hosts the PostgreSQL database. The API is the only application that connects to it.

The free tier suspends idle compute and resumes it on the next query. The first request after a quiet period can be slower. Schema changes are applied from the notes and migrations that will be kept in `doc/schema/`.

## How the three are wired

```text
Browser  ->  Vercel (Next.js)  ->  Workers (FastAPI)  ->  Neon (PostgreSQL)
```

Local development follows the same split: the Next.js dev server in `frontend/`, the FastAPI app in `backend/`, and a Neon database URL in the API environment. The storefront points at the local API instead of the Workers URL.

## First deployment boundary

The storefront deploys from the `frontend` directory on Vercel. The API uploads images to the public Neon Object Storage bucket `assets`, and the storefront displays those HTTPS addresses. Domain, email, and a production payment merchant are later steps. Online card payment stays off until the SSLCOMMERZ sandbox has been checked against the API callback URL.
