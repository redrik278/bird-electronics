from fastapi import Response

from app.core.config import Settings


def write_auth_cookies(response: Response, settings: Settings, access: str, refresh: str) -> None:
    secure = settings.app_env == "production"
    response.set_cookie(
        "bird_access",
        access,
        httponly=True,
        samesite="lax",
        secure=secure,
        max_age=settings.access_token_minutes * 60,
        path="/",
    )
    response.set_cookie(
        "bird_refresh",
        refresh,
        httponly=True,
        samesite="lax",
        secure=secure,
        max_age=settings.refresh_token_days * 24 * 60 * 60,
        path="/",
    )


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie("bird_access", path="/")
    response.delete_cookie("bird_refresh", path="/")
