import httpx

from app.core.config import Settings
from app.core.errors import AppError
from app.models.entities import Order


class SslCommerzGateway:
    """Starts a hosted SSLCOMMERZ session. The browser return URL does not mark an order paid."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def start(self, order: Order) -> str:
        if not self.settings.ssl_configured:
            raise AppError("Online payment is not configured yet. Choose cash on delivery.", 503)
        base = "https://sandbox.sslcommerz.com" if self.settings.app_env != "production" else "https://securepay.sslcommerz.com"
        origin = self.settings.public_api_url.rstrip("/")
        form = {
            "store_id": self.settings.ssl_store_id,
            "store_passwd": self.settings.ssl_store_password,
            "total_amount": f"{order.total_bdt:.2f}",
            "currency": "BDT",
            "tran_id": str(order.id),
            "success_url": f"{origin}/api/payments/ssl/callback",
            "fail_url": f"{origin}/api/payments/ssl/callback",
            "cancel_url": f"{origin}/api/payments/ssl/callback",
            "ipn_url": f"{origin}/api/payments/ssl/ipn",
            "cus_name": order.shipping_name,
            "cus_email": order.shipping_email,
            "cus_add1": order.shipping_address,
            "cus_city": "Bangladesh",
            "cus_postcode": "0000",
            "cus_country": "Bangladesh",
            "cus_phone": order.shipping_phone,
            "shipping_method": "Courier",
            "product_name": "Bird Electronics order",
            "product_category": "Electronics",
            "product_profile": "general",
            "ship_name": order.shipping_name,
            "ship_add1": order.shipping_address,
            "ship_city": "Bangladesh",
            "ship_postcode": "0000",
            "ship_country": "Bangladesh",
        }
        try:
            response = httpx.post(f"{base}/gwprocess/v4/api.php", data=form, timeout=15)
            response.raise_for_status()
            payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise AppError("Payment service unavailable. No payment was taken. Please try again.", 503) from exc
        url = str(payload.get("GatewayPageURL") or "")
        if not url.startswith("https://"):
            raise AppError("Payment service unavailable. No payment was taken. Please try again.", 503)
        return url
