# Security

## Transport and browsers

- Production cookies are `Secure`. Local Docker is HTTP on purpose.
- CORS allows only origins in `CORS_ORIGINS`. Credentials are allowed so the storefront can send cookies.
- Responses are JSON. Errors are `{"error": "message"}` and do not include stack traces, SQL, or the secret.

## Passwords and secrets

- Passwords are hashed with Argon2. The API never logs them.
- `JWT_SECRET`, `DATABASE_URL`, and `SSL_WEBHOOK_TOKEN` stay in the environment.
- Refresh tokens and webhook comparisons use SHA-256 and a constant-time compare.

## Data rules

- SQL goes through SQLAlchemy parameters. Do not build SQL by concatenating request strings.
- Product search input is trimmed and capped at 100 characters.
- A published product needs a price above zero. Singer and RANGS brands are rejected.
- Images on a product must be empty or an `https://` URL no longer than 1000 characters.
- Checkout loads the product row `FOR UPDATE`, in id order, and copies `price_bdt` onto the order line. The client price is ignored.
- Cancelling an order returns stock once. The status machine cannot cancel twice.
- An SSLCOMMERZ notification is ignored unless `SSL_WEBHOOK_TOKEN` matches and the amount equals `total_bdt`. Repeating a paid notification does not change the order again.
- Paid SSLCOMMERZ orders cannot be cancelled through the normal status route. That needs a refund, which this API does not pretend to complete.

## Rate and size limits

- Login failures: 8 per email per 15 minutes, stored in PostgreSQL so a restart does not clear the lockout.
- Cart: at most 40 distinct products, quantity 1–10 each.
- Catalog page size: default 24, maximum 60.
- Admin product lists: 200 rows.

## Free-tier abuse

Cache public catalog reads. Do not open a connection pool per request in production. Keep `/ready` as the only uncached database ping, and do not point a public health checker at it more than a few times per minute or Neon will stay awake.
