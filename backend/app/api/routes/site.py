from fastapi import APIRouter, Depends, Response

from app.api.deps import get_admin
from app.services.admin import AdminService

router = APIRouter(prefix="/api", tags=["site"])


@router.get("/site-appearance")
def appearance(response: Response, admin: AdminService = Depends(get_admin)) -> dict:
    response.headers["Cache-Control"] = "public, s-maxage=30, stale-while-revalidate=90"
    return admin.appearance()
