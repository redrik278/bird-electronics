# API conventions

Interactive docs are served by FastAPI at `/docs` (Swagger UI) and `/redoc`. The raw document is `/openapi.json`.

## Public routes

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Process is up. No database. |
| GET | `/ready` | Database answers `SELECT 1`. |
| GET | `/api/categories` | Seeded category list. |
| GET | `/api/products` | `q`, `category`, `brand`, `maxPrice`, `sort`, `page`, `limit`. |
| GET | `/api/products/brands` | Optional `category`. |
| GET | `/api/products/{slug}` | Active product only. |
| POST | `/api/auth/register` | Body `name`, `email`, `password`. |
| POST | `/api/auth/login` | Body `email`, `password`. Returns `accessToken` and `refreshToken`. |
| POST | `/api/auth/refresh` | Cookie or body `refreshToken`. |
| POST | `/api/auth/logout` | Revokes the refresh token. |
| GET | `/api/auth/me` | `{user, database}`. `user` is null when signed out. |
| POST | `/api/orders` | Signed-in checkout. Body matches the storefront cart. |
| GET | `/api/orders` | The caller’s orders. |
| GET | `/api/orders/{id}` | The caller’s order, or an admin. |
| GET | `/api/site-appearance` | Presentation JSON. |
| POST | `/api/payments/ssl/ipn` | Header `X-SSL-Token`. |

`sort` accepts `latest` (default), `price-asc`, `price-desc`, and `name`.

Checkout body:

```json
{
  "items": [{"id": "uuid", "quantity": 1}],
  "paymentMethod": "cod",
  "delivery": {
    "name": "Amina Rahman",
    "email": "amina@example.com",
    "phone": "01700000000",
    "address": "12 Road, Dhanmondi, Dhaka",
    "area": "dhaka"
  }
}
```

`paymentMethod` is `cod` or `sslcommerz`. Cash on delivery returns `{orderId, status}`. Card checkout returns `{orderId, paymentUrl}` only when the gateway env vars are set.

Send `Idempotency-Key` on checkout to make a retry return the same order.

## Admin routes

Require a user whose role is `admin`.

| Method | Path |
|---|---|
| GET, POST | `/api/admin/products` |
| PATCH | `/api/admin/products/{id}` |
| GET | `/api/admin/orders` |
| PATCH | `/api/admin/orders/{id}` |
| GET | `/api/admin/customers` |
| GET | `/api/admin/media` |
| PATCH | `/api/admin/media/{id}` |
| GET, PATCH | `/api/admin/site-settings` |
| GET | `/api/admin/payments` |
| PATCH | `/api/admin/payments/{id}` |

Order status moves are only `pending → processing|cancelled`, `paid → processing`, `processing → shipped|cancelled`, `shipped → delivered`. Cancelling a paid `sslcommerz` order returns an error instead of faking a refund.

Marking a COD payment paid requires the order to be `delivered`.
