from collections.abc import Iterator

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.cache import cache
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import password_hasher
from app.core.security import TokenService
from app.db.session import get_session
from app.models.entities import User
from app.repositories.store import Store
from app.services.admin import AdminService
from app.services.auth import AuthService
from app.services.catalog import CatalogService
from app.services.orders import OrderService

bearer = HTTPBearer(auto_error=False)


def get_db(session: Session = Depends(get_session)) -> Session:
    return session


def get_store(session: Session = Depends(get_db)) -> Store:
    return Store(session)


def get_auth(store: Store = Depends(get_store), settings: Settings = Depends(get_settings)) -> AuthService:
    return AuthService(store, settings, password_hasher, TokenService(settings), cache)


def get_catalog(store: Store = Depends(get_store), settings: Settings = Depends(get_settings)) -> CatalogService:
    return CatalogService(store, settings, cache)


def get_orders(store: Store = Depends(get_store), settings: Settings = Depends(get_settings)) -> OrderService:
    return OrderService(store, settings, cache)


def get_admin(store: Store = Depends(get_store)) -> AdminService:
    return AdminService(store, cache)


def _token(request: Request, credentials: HTTPAuthorizationCredentials | None) -> str | None:
    if credentials and credentials.scheme.lower() == "bearer":
        return credentials.credentials
    return request.cookies.get("bird_access")


def require_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    auth: AuthService = Depends(get_auth),
) -> User:
    raw = _token(request, credentials)
    if not raw:
        raise AppError("Please sign in.", 401)
    return auth.load_access_user(raw)


def require_admin(user: User = Depends(require_user)) -> User:
    if user.role != "admin":
        raise AppError("Forbidden", 403)
    return user


def optional_token(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> str | None:
    return _token(request, credentials)


def session_iter() -> Iterator[Session]:
    yield from get_session()
