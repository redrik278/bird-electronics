import uuid
from datetime import UTC, datetime, timedelta

from app.core.cache import MemoryCache
from app.core.config import Settings
from app.core.errors import AppError
from app.core.security import PasswordHasher, TokenService, hash_token
from app.models.entities import LoginAttempt, RefreshToken, User
from app.repositories.store import Store
from app.schemas.dto import LoginIn, RegisterIn

LOGIN_LIMIT = 8
LOGIN_WINDOW = timedelta(minutes=15)


class AuthService:
    def __init__(self, store: Store, settings: Settings, passwords: PasswordHasher, tokens: TokenService, cache: MemoryCache) -> None:
        self.store = store
        self.settings = settings
        self.passwords = passwords
        self.tokens = tokens
        self.cache = cache

    def register(self, body: RegisterIn) -> dict:
        if self.store.user_by_email(body.email):
            raise AppError("An account with this email already exists.", 409)
        user = User(full_name=body.name, email=body.email, password_hash=self.passwords.hash(body.password), role="customer")
        self.store.add(user)
        self.store.session.flush()
        return self._session_payload(user)

    def login(self, body: LoginIn) -> dict:
        email = body.email.strip().lower()
        if self._blocked(email):
            raise AppError("Too many attempts. Retry later.", 429)
        user = self.store.user_by_email(email)
        if user is None or not user.active or not self.passwords.verify(body.password, user.password_hash):
            self._record_failure(email)
            raise AppError("Invalid credentials", 401)
        self._clear_failures(email)
        return self._session_payload(user)

    def refresh(self, raw_token: str | None) -> dict:
        if not raw_token:
            raise AppError("Please sign in.", 401)
        row = self.store.refresh_by_hash(hash_token(raw_token), lock=True)
        now = datetime.now(UTC)
        if row is None or row.expires_at < now:
            raise AppError("Please sign in.", 401)
        if row.revoked_at is not None:
            self.store.revoke_refresh_tokens(row.user_id)
            self.store.commit()
            raise AppError("Please sign in.", 401)
        user = self.store.user_by_id(row.user_id)
        if user is None or not user.active:
            raise AppError("Please sign in.", 401)
        row.revoked_at = now
        return self._session_payload(user)

    def logout(self, raw_token: str | None) -> None:
        if not raw_token:
            return
        row = self.store.refresh_by_hash(hash_token(raw_token))
        if row and row.revoked_at is None:
            row.revoked_at = datetime.now(UTC)

    def _session_payload(self, user: User) -> dict:
        raw, digest, expires = self.tokens.issue_refresh()
        self.store.add(RefreshToken(user_id=user.id, token_hash=digest, expires_at=expires))
        access = self.tokens.issue_access(user.id, user.role, user.email)
        return {
            "ok": True,
            "role": user.role,
            "userId": str(user.id),
            "accessToken": access,
            "refreshToken": raw,
        }

    def _attempt_key(self, email: str) -> str:
        return hash_token("login:" + email.strip().lower())

    def _blocked(self, email: str) -> bool:
        row = self.store.attempt(self._attempt_key(email))
        if row is None:
            return False
        if row.window_started < datetime.now(UTC) - LOGIN_WINDOW:
            return False
        return row.attempts >= LOGIN_LIMIT

    def _record_failure(self, email: str) -> None:
        key = self._attempt_key(email)
        now = datetime.now(UTC)
        row = self.store.attempt(key)
        if row is None or row.window_started < now - LOGIN_WINDOW:
            if row is None:
                self.store.add(LoginAttempt(key=key, attempts=1, window_started=now))
            else:
                row.attempts = 1
                row.window_started = now
        else:
            row.attempts += 1
        self.store.commit()

    def _clear_failures(self, email: str) -> None:
        row = self.store.attempt(self._attempt_key(email))
        if row is not None:
            self.store.session.delete(row)

    def public_user(self, user: User) -> dict:
        return {"id": str(user.id), "email": user.email, "name": user.full_name, "role": user.role}

    def load_access_user(self, token: str) -> User:
        claims = self.tokens.decode_access(token)
        try:
            user_id = uuid.UUID(claims["sub"])
        except ValueError as exc:
            raise AppError("Please sign in.", 401) from exc
        user = self.store.user_by_id(user_id)
        if user is None or not user.active:
            raise AppError("Please sign in.", 401)
        return user
