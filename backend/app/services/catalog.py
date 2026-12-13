from app.core.cache import MemoryCache
from app.core.config import Settings
from app.core.errors import AppError
from app.domain.policy import brand_allowed
from app.models.entities import Product
from app.repositories.store import Store


class CatalogService:
    def __init__(self, store: Store, settings: Settings, cache: MemoryCache) -> None:
        self.store = store
        self.settings = settings
        self.cache = cache

    def categories(self) -> list[dict]:
        cached = self.cache.get("catalog:categories")
        if cached is not None:
            return cached
        payload = [
            {"slug": row.slug, "title": row.title, "caption": row.caption}
            for row in self.store.categories()
        ]
        self.cache.set("catalog:categories", payload, self.settings.cache_ttl_seconds)
        return payload

    def products(self, *, page: int, limit: int, category: str, brand: str, max_price: int | None, sort: str, query: str) -> dict:
        page = min(max(page, 1), 100_000)
        limit = min(max(limit, 1), 60)
        sort = sort if sort in {"latest", "price-asc", "price-desc", "name"} else "latest"
        query = query.strip()[:100]
        category = category.strip()[:50]
        brand = brand.strip()[:50]
        key = f"catalog:products:{page}:{limit}:{category}:{brand}:{max_price}:{sort}:{query}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        rows = self.store.search_products(
            category=category,
            brand=brand,
            max_price=max_price,
            query=query,
            sort=sort,
            limit=limit + 1,
            offset=(page - 1) * limit,
        )
        has_more = len(rows) > limit
        payload = {
            "products": [self.public_product(row) for row in rows[:limit] if brand_allowed(row.brand)],
            "page": page,
            "limit": limit,
            "hasMore": has_more,
        }
        self.cache.set(key, payload, self.settings.cache_ttl_seconds)
        return payload

    def brands(self, category: str) -> dict:
        category = category.strip()[:50]
        key = f"catalog:brands:{category}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        names = [name for name in self.store.brands(category) if brand_allowed(name)]
        payload = {"brands": names}
        self.cache.set(key, payload, self.settings.cache_ttl_seconds)
        return payload

    def product(self, slug: str) -> dict:
        key = f"catalog:slug:{slug}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        row = self.store.product_by_slug(slug, active_only=True)
        if row is None or not brand_allowed(row.brand):
            raise AppError("Product not found.", 404)
        payload = self.public_product(row)
        self.cache.set(key, payload, self.settings.cache_ttl_seconds)
        return payload

    @staticmethod
    def public_product(row: Product) -> dict:
        return {
            "id": str(row.id),
            "slug": row.slug,
            "title": row.title,
            "brand": row.brand,
            "category": row.category_slug,
            "price": row.price_bdt,
            "oldPrice": row.compare_at_bdt,
            "stock": row.stock,
            "featured": row.featured,
            "badge": row.badge,
            "short": row.short_description,
            "emoji": row.emoji,
            "accent": row.accent,
            "specs": row.specifications or {},
            "image": row.image_url,
            "active": row.active,
        }
