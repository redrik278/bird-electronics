from fastapi import APIRouter, Depends, Header

from app.api.deps import get_orders, require_admin
from app.models.entities import User
from app.schemas.dto import CodCollectionIn, WebhookIn
from app.services.orders import OrderService

router = APIRouter(tags=["payments"])


@router.post("/api/payments/ssl/ipn")
def ipn(
    body: WebhookIn,
    orders: OrderService = Depends(get_orders),
    x_ssl_token: str = Header(default="", alias="X-SSL-Token"),
) -> dict:
    return orders.apply_webhook(x_ssl_token, body)


@router.get("/api/payments/ssl/callback")
def callback() -> dict:
    return {"ok": True, "message": "The order is updated only from the signed server notification."}


@router.post("/api/payments/ssl/callback")
def callback_post() -> dict:
    return {"ok": True, "message": "The order is updated only from the signed server notification."}


@router.get("/api/admin/payments")
def payments(user: User = Depends(require_admin), orders: OrderService = Depends(get_orders)) -> dict:
    del user
    return orders.payments()


@router.patch("/api/admin/payments/{order_id}")
def collect(
    order_id: str,
    body: CodCollectionIn,
    user: User = Depends(require_admin),
    orders: OrderService = Depends(get_orders),
) -> dict:
    return orders.collect_cod(user, order_id, body)
