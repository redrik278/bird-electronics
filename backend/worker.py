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
    "AWS_ENDPOINT_URL_S3",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_REGION",
    "AWS_BUCKET",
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
