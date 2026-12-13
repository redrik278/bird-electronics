import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.models.entities import (
    AuditLog,
    Category,
    LoginAttempt,
    Order,
    OrderItem,
    PaymentEvent,
    Product,
    RefreshToken,
    SiteSetting,
    StockMovement,
    User,
)


class Store:
    """Query object shared by services. One session, one transaction."""

    def __init__(self, session: Session) -> None:
        self.session = session

    def commit(self) -> None:
        self.session.commit()

    def user_by_email(self, email: str) -> User | None:
        return self.session.scalar(select(User).where(User.email == email))

    def user_by_id(self, user_id: uuid.UUID) -> User | None:
        return self.session.get(User, user_id)

    def add(self, row: object) -> None:
        self.session.add(row)

    def attempt(self, key: str) -> LoginAttempt | None:
        return self.session.get(LoginAttempt, key)

    def refresh_by_hash(self, token_hash: str, lock: bool = False) -> RefreshToken | None:
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        if lock:
            stmt = stmt.with_for_update()
        return self.session.scalar(stmt)

    def revoke_refresh_tokens(self, user_id: uuid.UUID) -> None:
        rows = self.session.scalars(select(RefreshToken).where(RefreshToken.user_id == user_id)).all()
        now = datetime.now(UTC)
        for row in rows:
            if row.revoked_at is None:
                row.revoked_at = now

    def categories(self) -> list[Category]:
        return list(self.session.scalars(select(Category).order_by(Category.sort_order)).all())

    def category(self, slug: str) -> Category | None:
        return self.session.get(Category, slug)

    def lock_products(self, ids: list[uuid.UUID]) -> list[Product]:
        stmt = select(Product).where(Product.id.in_(ids)).order_by(Product.id).with_for_update()
        return list(self.session.scalars(stmt).all())

    def product(self, product_id: uuid.UUID, lock: bool = False) -> Product | None:
        if not lock:
            return self.session.get(Product, product_id)
        return self.session.scalar(select(Product).where(Product.id == product_id).with_for_update())

    def product_by_slug(self, slug: str, active_only: bool) -> Product | None:
        stmt = select(Product).where(Product.slug == slug)
        if active_only:
            stmt = stmt.where(Product.active.is_(True))
        return self.session.scalar(stmt)

    def order_by_id(self, order_id: uuid.UUID, lock: bool = False) -> Order | None:
        stmt = select(Order).where(Order.id == order_id)
        if lock:
            stmt = stmt.with_for_update()
        return self.session.scalar(stmt)

    def order_by_idempotency(self, key: str) -> Order | None:
        return self.session.scalar(select(Order).where(Order.idempotency_key == key))

    def order_items(self, order_id: uuid.UUID) -> list[OrderItem]:
        return list(self.session.scalars(select(OrderItem).where(OrderItem.order_id == order_id)).all())

    def orders_for_user(self, user_id: uuid.UUID) -> list[Order]:
        stmt = select(Order).where(Order.user_id == user_id).order_by(Order.created_at.desc()).limit(50)
        return list(self.session.scalars(stmt).all())

    def recent_orders(self, limit: int = 100) -> list[Order]:
        stmt = select(Order).order_by(Order.created_at.desc()).limit(limit)
        return list(self.session.scalars(stmt).all())

    def customers(self) -> list[User]:
        stmt = select(User).where(User.role == "customer").order_by(User.created_at.desc()).limit(200)
        return list(self.session.scalars(stmt).all())

    def admin_products(self) -> list[Product]:
        stmt = select(Product).order_by(Product.created_at.desc()).limit(200)
        return list(self.session.scalars(stmt).all())

    def site(self) -> SiteSetting | None:
        return self.session.get(SiteSetting, 1)

    def audit(self, actor: str, action: str, subject: str, detail: dict) -> None:
        self.session.add(AuditLog(actor=actor, action=action, subject=subject, detail=detail))

    def record_stock(self, product_id: uuid.UUID, order_id: uuid.UUID, delta: int, reason: str) -> None:
        self.session.add(StockMovement(product_id=product_id, order_id=order_id, delta=delta, reason=reason))

    def record_payment(self, order_id: uuid.UUID, provider: str, event_type: str, amount: int | None, detail: dict) -> None:
        self.session.add(
            PaymentEvent(order_id=order_id, provider=provider, event_type=event_type, amount_bdt=amount, detail=detail)
        )

    def touch(self, row: Product | Order | SiteSetting) -> None:
        row.updated_at = datetime.now(UTC)

    def product_count(self) -> int:
        return int(self.session.scalar(select(func.count()).select_from(Product)) or 0)

    def clear_rows(self) -> None:
        for table in reversed(Product.metadata.sorted_tables):
            self.session.execute(delete(table))

    def search_products(
        self,
        *,
        category: str,
        brand: str,
        max_price: int | None,
        query: str,
        sort: str,
        limit: int,
        offset: int,
    ) -> list[Product]:
        stmt = select(Product).where(Product.active.is_(True))
        if category:
            stmt = stmt.where(Product.category_slug == category)
        if brand:
            stmt = stmt.where(func.lower(Product.brand) == brand.lower())
        if max_price is not None:
            stmt = stmt.where(Product.price_bdt <= max_price)
        if query:
            pattern = like_pattern(query)
            stmt = stmt.where(
                Product.title.ilike(pattern, escape="\\")
                | Product.brand.ilike(pattern, escape="\\")
                | Product.short_description.ilike(pattern, escape="\\")
            )
        if sort == "price-asc":
            stmt = stmt.order_by(Product.price_bdt.asc(), Product.created_at.desc())
        elif sort == "price-desc":
            stmt = stmt.order_by(Product.price_bdt.desc(), Product.created_at.desc())
        elif sort == "name":
            stmt = stmt.order_by(Product.title.asc(), Product.created_at.desc())
        else:
            stmt = stmt.order_by(Product.created_at.desc())
        return list(self.session.scalars(stmt.limit(limit).offset(offset)).all())

    def brands(self, category: str) -> list[str]:
        stmt = select(Product.brand).where(Product.active.is_(True)).distinct()
        if category:
            stmt = stmt.where(Product.category_slug == category)
        names = [name for name in self.session.scalars(stmt).all() if name]
        return sorted(set(names), key=str.lower)


def like_pattern(query: str) -> str:
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"
