from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import password_hasher
from app.db.base import Base
from app.db.session import SessionLocal, configure_engine
from app.domain.categories import CATEGORIES
from app.domain.policy import normalize_email
from app.models.entities import Category, SiteSetting, User


def init_database() -> None:
    configure_engine()
    engine = SessionLocal.kw["bind"]
    Base.metadata.create_all(engine)
    session = SessionLocal()
    try:
        seed(session)
        session.commit()
    finally:
        session.close()


def seed(session: Session) -> None:
    existing = {row.slug for row in session.query(Category).all()}
    for index, (slug, title, caption) in enumerate(CATEGORIES):
        if slug not in existing:
            session.add(Category(slug=slug, title=title, caption=caption, sort_order=index))
    if session.get(SiteSetting, 1) is None:
        session.add(SiteSetting(id=1, presentation={}))
    _seed_admin(session)


def _seed_admin(session: Session) -> None:
    settings = get_settings()
    email = normalize_email(settings.admin_email)
    password = settings.admin_password
    if not email or not password:
        return
    if session.scalar(select(User).where(User.email == email)) is not None:
        return
    session.add(
        User(
            full_name="Bird Electronics",
            email=email,
            password_hash=password_hasher.hash(password),
            role="admin",
            active=True,
        )
    )
