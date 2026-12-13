import uuid
from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError

from app.core.cache import MemoryCache
from app.core.errors import AppError
from app.models.entities import Product, User
from app.repositories.store import Store
from app.schemas.dto import MediaIn, ProductIn, SiteSettingsIn
from app.services.catalog import CatalogService


class AdminService:
    def __init__(self, store: Store, cache: MemoryCache) -> None:
        self.store = store
        self.cache = cache

    def list_products(self) -> dict:
        return {"products": [self._admin_product(row) for row in self.store.admin_products() if self._visible(row)]}

    def create_product(self, body: ProductIn) -> dict:
        product = Product(
            slug=body.slug,
            title=body.title,
            brand=body.brand,
            category_slug=body.category,
            price_bdt=body.price,
            compare_at_bdt=body.oldPrice,
            stock=body.stock,
            active=body.active,
            featured=body.featured,
            badge=body.badge,
            short_description=body.short,
            emoji=body.emoji,
            accent=body.accent,
            specifications=body.specs,
            image_url=body.image,
        )
        self.store.add(product)
        try:
            self.store.session.flush()
        except IntegrityError as exc:
            raise AppError("A product with this slug already exists.", 409) from exc
        self.cache.clear()
        return {"id": str(product.id)}

    def update_product(self, product_id: str, body: ProductIn) -> dict:
        product = self._product(product_id)
        product.slug = body.slug
        product.title = body.title
        product.brand = body.brand
        product.category_slug = body.category
        product.price_bdt = body.price
        product.compare_at_bdt = body.oldPrice
        product.stock = body.stock
        product.active = body.active
        product.featured = body.featured
        product.badge = body.badge
        product.short_description = body.short
        product.emoji = body.emoji
        product.accent = body.accent
        product.specifications = body.specs
        product.image_url = body.image
        self.store.touch(product)
        try:
            self.store.session.flush()
        except IntegrityError as exc:
            raise AppError("A product with this slug already exists.", 409) from exc
        self.cache.clear()
        return {"id": str(product.id)}

    def media(self, query: str) -> dict:
        needle = query.strip().lower()
        rows = self.store.admin_products()
        if needle:
            rows = [row for row in rows if needle in row.title.lower() or needle in row.slug.lower()]
        return {"products": [self._admin_product(row) for row in rows]}

    def update_media(self, product_id: str, body: MediaIn) -> dict:
        if not body.rightsConfirmed:
            raise AppError("Confirm image rights before saving.", 400)
        product = self._product(product_id)
        product.image_url = body.imageUrl
        self.store.touch(product)
        self.cache.clear()
        return {"id": str(product.id), "image": product.image_url}

    def customers(self) -> dict:
        return {
            "customers": [
                {
                    "id": str(user.id),
                    "email": user.email,
                    "name": user.full_name,
                    "created_at": user.created_at.isoformat() if user.created_at else None,
                }
                for user in self.store.customers()
            ]
        }

    def appearance(self) -> dict:
        cached = self.cache.get("catalog:appearance")
        if cached is not None:
            return cached
        site = self.store.site()
        payload = {"presentation": site.presentation if site else {}}
        self.cache.set("catalog:appearance", payload, 30)
        return payload

    def update_settings(self, actor: User, body: SiteSettingsIn) -> dict:
        site = self.store.site()
        if site is None:
            raise AppError("Site settings are not ready.", 503)
        site.presentation = body.presentation
        site.updated_at = datetime.now(UTC)
        self.store.audit(actor.email, "site-settings", "1", {})
        self.cache.clear()
        return {"ok": True, "presentation": site.presentation}

    def settings(self) -> dict:
        site = self.store.site()
        return {"presentation": site.presentation if site else {}, "updated_at": site.updated_at.isoformat() if site and site.updated_at else None}

    def _product(self, product_id: str) -> Product:
        try:
            found = self.store.product(uuid.UUID(product_id))
        except ValueError as exc:
            raise AppError("Invalid id", 400) from exc
        if found is None:
            raise AppError("Product not found.", 404)
        return found

    @staticmethod
    def _visible(row: Product) -> bool:
        from app.domain.policy import brand_allowed

        return brand_allowed(row.brand)

    @staticmethod
    def _admin_product(row: Product) -> dict:
        payload = CatalogService.public_product(row)
        payload["version"] = row.updated_at.isoformat() if row.updated_at else None
        return payload
