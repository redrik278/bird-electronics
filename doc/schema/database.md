# Database schema

PostgreSQL 16. The canonical DDL is `postgresql.sql` in this folder. SQLAlchemy models in `backend/app/models/entities.py` must match it.

The shape is small on purpose. One thousand customers, their orders, and a few thousand products sit comfortably in the Neon free storage allowance. The indexes cover the queries the storefront actually runs.

## Tables

| Table | Purpose |
|---|---|
| `users` | Customer and admin accounts. Email is unique. |
| `refresh_tokens` | SHA-256 of refresh tokens. Revoked tokens stay in the row. |
| `login_attempts` | Failed-login window. Stored in PostgreSQL so a restart does not clear it. |
| `categories` | Storefront categories. Seeded on startup. Not a free-form string. |
| `products` | Sellable Bird Electronics inventory. Price and stock are integers. |
| `orders` | One checkout. Totals are integers in taka. |
| `order_items` | Price and title copied at sale time. |
| `stock_movements` | `reserved` and `released` deltas. An audit trail, not the live counter. Live stock is `products.stock`. |
| `payment_events` | SSLCOMMERZ or COD ledger notes. |
| `site_settings` | Single row `id = 1` for presentation JSON. |
| `audit_log` | Admin status changes and payment decisions. |

## Indexes

- `users.email` unique.
- `refresh_tokens.token_hash` unique.
- `products.slug` unique.
- `products (category_slug, price_bdt)` where `active` is true. This is the catalog filter.
- `products (brand)` where `active` is true. This is the brand list.
- `orders (user_id, created_at desc)` for the account page.
- `orders.idempotency_key` unique so a double submit returns one order.

## Checkout transaction

1. Lock the product rows with `SELECT … FOR UPDATE` ordered by id.
2. Reject the cart if any row is missing, inactive, or short on stock.
3. Insert the order and lines using the database price.
4. Subtract stock and insert a `reserved` movement.
5. Commit.

Cancel locks the order, checks the transition, adds stock back, and inserts a `released` movement.

## What is not in this database

The researched market catalog stays in the Next.js app. Those rows have no stock and must not be inserted here as sellable products.
