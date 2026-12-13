# Backend code standard

Python 3.11+. FastAPI, Pydantic v2, SQLAlchemy 2.0.

## Layout

```text
backend/app/
  main.py            application factory, Swagger, exception handlers
  core/              settings, passwords, JWT, cache, errors
  db/                engine and session
  models/            SQLAlchemy tables
  domain/            categories, brand policy, order transitions
  schemas/           Pydantic request and response models
  repositories/      queries only
  services/          transactions and policies
  api/               routers and dependencies
backend/tests/       one module per API group
```

## Rules

- Type every public method. Prefer dataclasses or Pydantic models over loose dictionaries once a value crosses a layer.
- A router does not run SQL. A repository does not check passwords or order transitions. A service does not know about `Request`.
- Raise `AppError` subclasses for expected failures. The app turns them into `{"error": "..."}` with the right status code.
- Money is an integer number of taka. Never `float`.
- Timestamps are timezone-aware UTC.
- New tables and columns ship with the SQLAlchemy model and `doc/schema/postgresql.sql` together.
- Settings come from the environment. Do not read `os.environ` inside a service.
- Tests use the Docker database on port 6432 and call the real ASGI app. Do not mock the database for an API test.

## Names

- Tables are plural snake_case (`order_items`).
- Routes live under `/api` except `/health`, `/ready`, `/docs`, `/redoc`, and `/openapi.json`.
- JSON for the storefront keeps the existing names: `price`, `oldPrice`, `total_bdt`, `orderId`, `error`.
