# Testing

API tests run against PostgreSQL in Docker, not an in-memory substitute. The database from `backend/docker-compose.yml` listens on port **6432**. Tests use the `bird_test` database. The app you run by hand uses `bird`.

## Command

```powershell
cd backend
docker compose up -d
python -m pytest
```

Each test starts from empty tables, seeds categories, and calls the FastAPI app with `TestClient`. The suite must cover every route:

- Health and readiness
- Register, login, refresh, logout, me, rejected passwords, duplicate email, login lockout
- Categories, product list, filters, brands, product page, blocked brands
- Checkout, stock, idempotency, order list, order detail
- Admin products, order transitions, stock returned on cancel, customers, media, site settings
- COD collection and the SSLCOMMERZ webhook
- Swagger (`/docs`) and the OpenAPI document

A test that only checks a status code is not enough. Assert the JSON the storefront reads: `error`, `orderId`, `total_bdt`, `hasMore`, `role`.

## Rules

- Do not point tests at the `bird` database.
- Do not call SSLCOMMERZ. The webhook test sends `SSL_WEBHOOK_TOKEN`.
- Leave Docker running while developing so `/ready` and pytest share the same server.
