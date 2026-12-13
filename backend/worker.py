import os

from workers import WorkerEntrypoint, asgi

_ENV_KEYS = (
    "APP_ENV",
    "APP_RUNTIME",
    "DATABASE_URL",
    "JWT_SECRET",
    "ACCESS_TOKEN_MINUTES",
    "REFRESH_TOKEN_DAYS",
    "SHIPPING_DHAKA_BDT",
    "SHIPPING_OUTSIDE_BDT",
    "CORS_ORIGINS",
    "SSL_STORE_ID",
    "SSL_STORE_PASSWORD",
    "SSL_WEBHOOK_TOKEN",
    "PUBLIC_API_URL",
    "CACHE_TTL_SECONDS",
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET",
    "R2_PUBLIC_BASE_URL",
    "ADMIN_EMAIL",
    "ADMIN_PASSWORD",
)


def _apply_env(env) -> None:
    for key in _ENV_KEYS:
        value = getattr(env, key, None)
        if value is not None and str(value) != "":
            os.environ[key] = str(value)


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        _apply_env(self.env)
        from app.main import app

        return await asgi.fetch(app, request, self.env)
