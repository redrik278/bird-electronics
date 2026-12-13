from fastapi import APIRouter, Depends, Request, Response

from app.api.cookies import clear_auth_cookies, write_auth_cookies
from app.api.deps import get_auth, optional_token
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.schemas.dto import LoginIn, RefreshIn, RegisterIn
from app.services.auth import AuthService

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", status_code=201)
def register(body: RegisterIn, response: Response, auth: AuthService = Depends(get_auth), settings: Settings = Depends(get_settings)) -> dict:
    payload = auth.register(body)
    write_auth_cookies(response, settings, payload["accessToken"], payload["refreshToken"])
    return payload


@router.post("/login")
def login(body: LoginIn, response: Response, auth: AuthService = Depends(get_auth), settings: Settings = Depends(get_settings)) -> dict:
    payload = auth.login(body)
    write_auth_cookies(response, settings, payload["accessToken"], payload["refreshToken"])
    return payload


@router.post("/refresh")
def refresh(request: Request, body: RefreshIn, response: Response, auth: AuthService = Depends(get_auth), settings: Settings = Depends(get_settings)) -> dict:
    raw = body.refreshToken or request.cookies.get("bird_refresh")
    payload = auth.refresh(raw)
    write_auth_cookies(response, settings, payload["accessToken"], payload["refreshToken"])
    return payload


@router.post("/logout")
def logout(request: Request, response: Response, auth: AuthService = Depends(get_auth)) -> dict:
    auth.logout(request.cookies.get("bird_refresh"))
    clear_auth_cookies(response)
    return {"ok": True}


@router.get("/me")
def me(token: str | None = Depends(optional_token), auth: AuthService = Depends(get_auth)) -> dict:
    if not token:
        return {"user": None, "database": True}
    try:
        user = auth.load_access_user(token)
    except AppError:
        return {"user": None, "database": True}
    return {"user": auth.public_user(user), "database": True}
