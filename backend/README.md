# Backend

FastAPI service for Bird Electronics.

- **Runtime:** Cloudflare Workers, free plan
- **Database:** PostgreSQL on Neon, free tier
- **Owns:** accounts, catalog writes, orders, stock, and payments

This folder is the home for that service. How it fits the storefront and Neon is described in `doc/architecture.md` and `doc/platforms.md`. The routes that do this work today still live in `frontend/src/app/api` and will move here as the split is implemented.
