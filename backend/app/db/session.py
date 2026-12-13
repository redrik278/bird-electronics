from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import Settings, get_settings

SessionLocal = sessionmaker(autoflush=False, expire_on_commit=False)


def configure_engine(settings: Settings | None = None) -> None:
    current = settings or get_settings()
    if current.app_runtime == "workers":
        engine = create_engine(current.database_url, poolclass=NullPool, pool_pre_ping=True)
    else:
        engine = create_engine(
            current.database_url,
            pool_size=current.db_pool_size,
            max_overflow=current.db_max_overflow,
            pool_pre_ping=True,
        )
    SessionLocal.configure(bind=engine)


def get_session() -> Iterator[Session]:
    if SessionLocal.kw.get("bind") is None:
        configure_engine()
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
