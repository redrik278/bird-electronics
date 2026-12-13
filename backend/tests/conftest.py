import os

os.environ["DATABASE_URL"] = "postgresql+psycopg://bird:bird@127.0.0.1:6432/bird_test"
os.environ["JWT_SECRET"] = "test-secret-key-must-be-32-characters"
os.environ["SHIPPING_DHAKA_BDT"] = "80"
os.environ["SHIPPING_OUTSIDE_BDT"] = "150"
os.environ["SSL_WEBHOOK_TOKEN"] = "test-webhook-token"
os.environ["APP_ENV"] = "local"
os.environ["APP_RUNTIME"] = "local"
os.environ["CORS_ORIGINS"] = "http://localhost:3000"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text

from app.bootstrap import seed
from app.core.cache import cache
from app.db.session import SessionLocal, configure_engine
from app.main import create_app
from app.models.entities import User


def _database_is_up() -> None:
    configure_engine()
    try:
        with SessionLocal() as session:
            session.execute(text("SELECT 1"))
    except Exception as exc:
        raise RuntimeError("PostgreSQL is not reachable on 127.0.0.1:6432. Start it with docker compose up -d in backend.") from exc


_database_is_up()


@pytest.fixture
def client():
    app = create_app()
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def clean_database(client):
    del client
    cache.clear()
    session = SessionLocal()
    try:
        from app.repositories.store import Store

        Store(session).clear_rows()
        seed(session)
        session.commit()
    finally:
        session.close()
    yield


@pytest.fixture
def password() -> str:
    return "correct-horse-battery"


def register(client: TestClient, email: str, password: str, name: str = "Amina Rahman"):
    return client.post("/api/auth/register", json={"name": name, "email": email, "password": password})


def promote(email: str) -> None:
    session = SessionLocal()
    try:
        user = session.scalar(select(User).where(User.email == email))
        assert user is not None
        user.role = "admin"
        session.commit()
    finally:
        session.close()


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}
