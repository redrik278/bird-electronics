from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "local"
    app_runtime: str = "local"
    database_url: str
    jwt_secret: str
    access_token_minutes: int = 15
    refresh_token_days: int = 14
    shipping_dhaka_bdt: int | None = None
    shipping_outside_bdt: int | None = None
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    ssl_store_id: str = ""
    ssl_store_password: str = ""
    ssl_webhook_token: str = ""
    public_api_url: str = "http://localhost:8000"
    db_pool_size: int = 5
    db_max_overflow: int = 2
    cache_ttl_seconds: int = 30
    aws_endpoint_url_s3: str = ""
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    aws_region: str = "ap-southeast-1"
    aws_bucket: str = "assets"
    admin_email: str = ""
    admin_password: str = ""

    @field_validator("shipping_dhaka_bdt", "shipping_outside_bdt", mode="before")
    @classmethod
    def blank_fee_is_unset(cls, value: object) -> object:
        if value is None or value == "":
            return None
        return value

    @field_validator("jwt_secret")
    @classmethod
    def secret_is_long_enough(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("JWT_SECRET must be at least 32 characters.")
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]

    @property
    def shipping_configured(self) -> bool:
        return self.shipping_dhaka_bdt is not None and self.shipping_outside_bdt is not None

    def shipping_fee(self, area: str) -> int:
        if area == "dhaka" and self.shipping_dhaka_bdt is not None:
            return self.shipping_dhaka_bdt
        if area == "outside" and self.shipping_outside_bdt is not None:
            return self.shipping_outside_bdt
        raise ValueError("Shipping is not configured.")

    @property
    def ssl_configured(self) -> bool:
        return bool(self.ssl_store_id and self.ssl_store_password and self.public_api_url)

    @property
    def storage_configured(self) -> bool:
        return bool(
            self.aws_endpoint_url_s3.startswith("https://")
            and self.aws_access_key_id
            and self.aws_secret_access_key
            and self.aws_region
            and self.aws_bucket
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
