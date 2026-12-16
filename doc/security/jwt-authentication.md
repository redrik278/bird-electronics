# JWT authentication

Access tokens are JSON Web Tokens signed with HMAC-SHA256. Refresh tokens are opaque and stored only as a SHA-256 hash, so a restart or another function instance can still validate them.

## Tokens

| Token | Lifetime | Where it lives | Checked against the database |
|---|---|---|---|
| Access | 15 minutes | `Authorization: Bearer` and httpOnly cookie `bird_access` | Catalog routes trust the signature only. Checkout and admin load the user by primary key so a disabled account stops immediately. |
| Refresh | 14 days | httpOnly cookie `bird_refresh` or JSON `refreshToken` | Yes. The hash must exist, be unexpired, and not be revoked. |

Access claims are `sub` (user id), `role` (`customer` or `admin`), and `email`. The signing secret is `JWT_SECRET`, at least 32 characters, and it is never committed.

## Flows

1. **Register.** Validate name, email, and a password of 12–128 characters. Store an Argon2 hash. Issue both tokens.
2. **Login.** Same error text for an unknown email and a wrong password. Record failed attempts in `login_attempts`. Eight failures in 15 minutes returns 429. Success clears the counter.
3. **Refresh.** Rotate the refresh token: revoke the presented hash, store a new one, issue a new access token. A reused revoked token stays revoked.
4. **Logout.** Revoke the refresh token and clear both cookies.
5. **Admin routes.** Require an access token whose `role` is `admin`.

Swagger at `/docs` uses the Bearer scheme. Paste the `accessToken` from login.

## Cookies

`bird_access` and `bird_refresh` are `HttpOnly` and `SameSite=Lax`. `Secure` is on when `APP_ENV=production`. The storefront on another origin must send `credentials` and be listed in `CORS_ORIGINS`.
