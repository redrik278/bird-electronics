import uuid
from datetime import UTC, datetime
from decimal import Decimal, InvalidOperation

from app.core.cache import MemoryCache
from app.core.config import Settings
from app.core.errors import AppError
from app.core.security import tokens_match
from app.domain.policy import can_transition
from app.models.entities import Order, OrderItem, User
from app.repositories.store import Store
from app.schemas.dto import CheckoutIn, CodCollectionIn, OrderStatusIn, WebhookIn
from app.services.gateway import SslCommerzGateway


class OrderService:
    def __init__(self, store: Store, settings: Settings, cache: MemoryCache) -> None:
        self.store = store
        self.settings = settings
        self.cache = cache
        self.gateway = SslCommerzGateway(settings)

    def place(self, user: User, body: CheckoutIn, idempotency_key: str | None) -> dict:
        if not self.settings.shipping_configured:
            raise AppError("Checkout requires approved delivery charges. Contact Bird Electronics.", 503)
        if body.paymentMethod == "sslcommerz" and not self.settings.ssl_configured:
            raise AppError("Online payment is not configured yet. Choose cash on delivery.", 503)
        key = (idempotency_key or "").strip()[:80] or None
        if key:
            existing = self.store.order_by_idempotency(key)
            if existing is not None:
                if existing.user_id != user.id:
                    raise AppError("This checkout was already used.", 409)
                return self._created(existing)
        ids = [uuid.UUID(item.id) for item in body.items]
        locked = {row.id: row for row in self.store.lock_products(ids)}
        if len(locked) != len(ids):
            raise AppError("An item is unavailable or has insufficient stock.", 400)
        subtotal = 0
        lines: list[tuple] = []
        for item in body.items:
            product = locked[uuid.UUID(item.id)]
            if not product.active or product.stock < item.quantity or product.price_bdt <= 0:
                raise AppError("An item is unavailable or has insufficient stock.", 400)
            subtotal += product.price_bdt * item.quantity
            lines.append((product, item.quantity))
        shipping = self.settings.shipping_fee(body.delivery.area)
        status = "pending" if body.paymentMethod == "cod" else "pending_payment"
        order = Order(
            user_id=user.id,
            idempotency_key=key,
            subtotal_bdt=subtotal,
            shipping_bdt=shipping,
            total_bdt=subtotal + shipping,
            shipping_name=body.delivery.name.strip(),
            shipping_email=body.delivery.email.strip().lower(),
            shipping_phone=body.delivery.phone.strip(),
            shipping_address=body.delivery.address.strip(),
            shipping_area=body.delivery.area,
            payment_method=body.paymentMethod,
            payment_status="unpaid",
            status=status,
        )
        self.store.add(order)
        self.store.session.flush()
        for product, quantity in lines:
            product.stock -= quantity
            self.store.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    product_title=product.title,
                    unit_price_bdt=product.price_bdt,
                    quantity=quantity,
                )
            )
            self.store.record_stock(product.id, order.id, -quantity, "reserved")
        payload = self._created(order)
        if order.payment_method == "sslcommerz":
            payload["paymentUrl"] = self.gateway.start(order)
        self.cache.clear()
        return payload

    def list_for(self, user: User) -> dict:
        return {
            "orders": [
                {
                    "id": str(order.id),
                    "total_bdt": order.total_bdt,
                    "status": order.status,
                    "created_at": self._iso(order.created_at),
                }
                for order in self.store.orders_for_user(user.id)
            ]
        }

    def detail(self, user: User, order_id: str) -> dict:
        order = self._owned(user, order_id)
        return self._detail(order)

    def admin_list(self) -> dict:
        return {
            "orders": [
                {
                    "id": str(order.id),
                    "shipping_name": order.shipping_name,
                    "total_bdt": order.total_bdt,
                    "payment_method": order.payment_method,
                    "payment_status": order.payment_status,
                    "status": order.status,
                    "created_at": self._iso(order.created_at),
                }
                for order in self.store.recent_orders()
            ]
        }

    def transition(self, actor: User, order_id: str, body: OrderStatusIn) -> dict:
        if body.status not in {"processing", "shipped", "delivered", "cancelled"}:
            raise AppError("Invalid transition", 400)
        order = self._lock_order(order_id)
        if not can_transition(order.status, body.status):
            raise AppError("Invalid transition", 400)
        if body.status == "cancelled" and order.payment_method == "sslcommerz" and order.status in {"paid", "processing"}:
            raise AppError("This paid card order needs a refund before it can be cancelled.", 400)
        previous = order.status
        order.status = body.status
        self.store.touch(order)
        if body.status == "cancelled":
            self._release_stock(order)
        self.cache.clear()
        self.store.audit(actor.email, "order-status", str(order.id), {"from": previous, "to": body.status})
        return {"result": "ok", "status": order.status}

    def payments(self) -> dict:
        return {
            "payments": [
                {
                    "id": str(order.id),
                    "payment_method": order.payment_method,
                    "payment_status": order.payment_status,
                    "status": order.status,
                    "total_bdt": order.total_bdt,
                    "created_at": self._iso(order.created_at),
                }
                for order in self.store.recent_orders()
            ]
        }

    def collect_cod(self, actor: User, order_id: str, body: CodCollectionIn) -> dict:
        order = self._lock_order(order_id)
        if order.payment_method != "cod" or order.status != "delivered" or order.payment_status == "paid":
            raise AppError("COD can be marked paid only after delivery, and only once.", 400)
        if body.amount != order.total_bdt:
            raise AppError("Collected amount must match the order total.", 400)
        order.payment_status = "paid"
        self.store.touch(order)
        self.store.record_payment(order.id, "cod", "collected", body.amount, {"courierReference": body.courierReference})
        self.store.audit(actor.email, "cod-collected", str(order.id), {"amount": body.amount, "courierReference": body.courierReference})
        return {"ok": True, "payment_status": order.payment_status}

    def apply_webhook(self, token: str, body: WebhookIn) -> dict:
        if not self.settings.ssl_webhook_token:
            raise AppError("Online payment is not configured yet.", 503)
        if not tokens_match(token, self.settings.ssl_webhook_token):
            raise AppError("Invalid payment notification.", 403)
        if body.currency.upper() != "BDT":
            raise AppError("Currency must be BDT.", 400)
        order = self._lock_order(body.tran_id)
        if order.payment_method != "sslcommerz":
            raise AppError("This order is not waiting for card payment.", 400)
        if order.payment_status == "paid":
            return {"ok": True, "status": order.status}
        if body.status.upper() not in {"VALID", "VALIDATED"}:
            order.payment_status = "failed"
            self.store.touch(order)
            self.store.record_payment(order.id, "sslcommerz", "failed", None, {"status": body.status})
            return {"ok": True, "status": order.status}
        try:
            paid = Decimal(body.amount)
        except InvalidOperation as exc:
            raise AppError("Amount does not match the order.", 400) from exc
        if paid != Decimal(order.total_bdt):
            raise AppError("Amount does not match the order.", 400)
        order.payment_status = "paid"
        if order.status == "pending_payment":
            order.status = "paid"
        self.store.touch(order)
        self.store.record_payment(order.id, "sslcommerz", "paid", int(paid), {"status": body.status})
        return {"ok": True, "status": order.status}

    def _created(self, order: Order) -> dict:
        return {"orderId": str(order.id), "status": order.status}

    def _owned(self, user: User, order_id: str) -> Order:
        order = self.store.order_by_id(self._uuid(order_id))
        if order is None or (order.user_id != user.id and user.role != "admin"):
            raise AppError("Order not found.", 404)
        return order

    def _lock_order(self, order_id: str) -> Order:
        order = self.store.order_by_id(self._uuid(order_id), lock=True)
        if order is None:
            raise AppError("Order not found.", 404)
        return order

    def _release_stock(self, order: Order) -> None:
        for item in self.store.order_items(order.id):
            product = self.store.product(item.product_id, lock=True)
            if product is None:
                continue
            product.stock += item.quantity
            self.store.record_stock(product.id, order.id, item.quantity, "released")

    def _detail(self, order: Order) -> dict:
        return {
            "id": str(order.id),
            "status": order.status,
            "paymentMethod": order.payment_method,
            "paymentStatus": order.payment_status,
            "subtotal_bdt": order.subtotal_bdt,
            "shipping_bdt": order.shipping_bdt,
            "total_bdt": order.total_bdt,
            "created_at": self._iso(order.created_at),
            "items": [
                {
                    "productId": str(item.product_id),
                    "title": item.product_title,
                    "quantity": item.quantity,
                    "unitPrice": item.unit_price_bdt,
                }
                for item in self.store.order_items(order.id)
            ],
        }

    @staticmethod
    def _uuid(value: str) -> uuid.UUID:
        try:
            return uuid.UUID(value)
        except ValueError as exc:
            raise AppError("Invalid id", 400) from exc

    @staticmethod
    def _iso(value: datetime | None) -> str | None:
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=UTC)
        return value.isoformat()
