# Storefront

Next.js app for Bird Electronics. It renders the shop and calls the FastAPI service. It does not connect to PostgreSQL.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000. `frontend/.env.local` must set `NEXT_PUBLIC_API_URL` to the API, for example `http://127.0.0.1:8000`, plus both shipping fees.

## Vercel

Create the Vercel project with the root directory set to `frontend`. Framework preset is Next.js (`vercel.json`).

Set these environment variables for Production and Preview:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | The public FastAPI origin |
| `NEXT_PUBLIC_SITE_URL` | The Vercel site URL |
| `NEXT_PUBLIC_SHIPPING_DHAKA_BDT` | Whole taka, for example `80` |
| `NEXT_PUBLIC_SHIPPING_OUTSIDE_BDT` | Whole taka, for example `150` |
| `API_URL` | Same origin as `NEXT_PUBLIC_API_URL`, used by the server rewrite |

The storefront displays images from `NEXT_PUBLIC_ASSET_BASE_URL`. The API uploads those files to the public Neon bucket `assets`. Do not put the storage key on Vercel.

Category icons, room photos, and brand logos are not in this folder. The copies for a later upload are in `backup/frontend-public` at the repository root.
