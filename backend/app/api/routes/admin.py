from fastapi import APIRouter, Depends, File, UploadFile

from app.api.deps import get_admin, require_admin
from app.core.config import Settings, get_settings
from app.models.entities import User
from app.schemas.dto import MediaIn, ProductIn, SiteSettingsIn
from app.services.admin import AdminService
from app.services.storage import ObjectStorage

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/products")
def list_products(user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    del user
    return admin.list_products()


@router.post("/products", status_code=201)
def create_product(body: ProductIn, user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    del user
    return admin.create_product(body)


@router.patch("/products/{product_id}")
def update_product(product_id: str, body: ProductIn, user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    del user
    return admin.update_product(product_id, body)


@router.get("/customers")
def customers(user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    del user
    return admin.customers()


@router.get("/media")
def media(q: str = "", user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    del user
    return admin.media(q)


@router.post("/media/uploads", status_code=201)
async def create_upload(
    file: UploadFile = File(),
    user: User = Depends(require_admin),
    settings: Settings = Depends(get_settings),
) -> dict:
    del user
    return ObjectStorage(settings).upload(file.content_type or "", await file.read())


@router.patch("/media/{product_id}")
def update_media(product_id: str, body: MediaIn, user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    del user
    return admin.update_media(product_id, body)


@router.get("/site-settings")
def read_settings(user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    del user
    return admin.settings()


@router.patch("/site-settings")
def write_settings(body: SiteSettingsIn, user: User = Depends(require_admin), admin: AdminService = Depends(get_admin)) -> dict:
    return admin.update_settings(user, body)
