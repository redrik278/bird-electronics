from fastapi import APIRouter, Depends, Response

from app.api.deps import get_catalog
from app.services.catalog import CatalogService

router = APIRouter(prefix="/api", tags=["catalog"])
PUBLIC_CACHE = "public, s-maxage=30, stale-while-revalidate=90"


@router.get("/categories")
def categories(response: Response, catalog: CatalogService = Depends(get_catalog)) -> dict:
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return {"categories": catalog.categories()}


@router.get("/products/brands")
def brands(response: Response, category: str = "", catalog: CatalogService = Depends(get_catalog)) -> dict:
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return catalog.brands(category)


@router.get("/products")
def products(
    response: Response,
    page: int = 1,
    limit: int = 24,
    category: str = "",
    brand: str = "",
    maxPrice: float | None = None,
    sort: str = "latest",
    q: str = "",
    catalog: CatalogService = Depends(get_catalog),
) -> dict:
    response.headers["Cache-Control"] = PUBLIC_CACHE
    price = int(maxPrice) if maxPrice is not None and maxPrice > 0 else None
    return catalog.products(page=page, limit=limit, category=category, brand=brand, max_price=price, sort=sort, query=q)


@router.get("/products/{slug}")
def product(slug: str, response: Response, catalog: CatalogService = Depends(get_catalog)) -> dict:
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return catalog.product(slug)
