from fastapi import APIRouter, Depends, Header

from app.api.deps import get_orders, require_admin, require_user
from app.models.entities import User
from app.schemas.dto import CheckoutIn, OrderStatusIn
from app.services.orders import OrderService

router = APIRouter(tags=["orders"])


@router.post("/api/orders", status_code=201)
def place(
    body: CheckoutIn,
    user: User = Depends(require_user),
    orders: OrderService = Depends(get_orders),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
) -> dict:
    return orders.place(user, body, idempotency_key)


@router.get("/api/orders")
def mine(user: User = Depends(require_user), orders: OrderService = Depends(get_orders)) -> dict:
    return orders.list_for(user)


@router.get("/api/orders/{order_id}")
def one(order_id: str, user: User = Depends(require_user), orders: OrderService = Depends(get_orders)) -> dict:
    return orders.detail(user, order_id)


@router.get("/api/admin/orders")
def admin_orders(user: User = Depends(require_admin), orders: OrderService = Depends(get_orders)) -> dict:
    del user
    return orders.admin_list()


@router.patch("/api/admin/orders/{order_id}")
def admin_status(order_id: str, body: OrderStatusIn, user: User = Depends(require_admin), orders: OrderService = Depends(get_orders)) -> dict:
    return orders.transition(user, order_id, body)
