import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher as Argon2Hasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import Settings
from app.core.errors import AppError


class PasswordHasher:
    def __init__(self) -> None:
        self._hasher = Argon2Hasher(parallelism=1)

    def hash(self, password: str) -> str:
        return self._hasher.hash(password)

    def verify(self, password: str, stored: str) -> bool:
        try:
            return self._hasher.verify(stored, password)
        except (VerifyMismatchError, Exception):
            return False


class TokenService:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def issue_access(self, user_id: uuid.UUID, role: str, email: str) -> str:
        expires = datetime.now(UTC) + timedelta(minutes=self._settings.access_token_minutes)
        payload = {"sub": str(user_id), "role": role, "email": email, "typ": "access", "exp": expires}
        return jwt.encode(payload, self._settings.jwt_secret, algorithm="HS256")

    def decode_access(self, token: str) -> dict[str, str]:
        try:
            payload = jwt.decode(token, self._settings.jwt_secret, algorithms=["HS256"])
        except jwt.PyJWTError as exc:
            raise AppError("Please sign in.", 401) from exc
        if payload.get("typ") != "access" or not payload.get("sub"):
            raise AppError("Please sign in.", 401)
        return payload

    def issue_refresh(self) -> tuple[str, str, datetime]:
        raw = secrets.token_urlsafe(32)
        expires = datetime.now(UTC) + timedelta(days=self._settings.refresh_token_days)
        return raw, hash_token(raw), expires


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def tokens_match(presented: str, expected: str) -> bool:
    if not presented or not expected:
        return False
    return hmac.compare_digest(presented, expected)


password_hasher = PasswordHasher()
