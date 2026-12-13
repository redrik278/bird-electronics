import uuid
from datetime import UTC, datetime

from app.db.session import SessionLocal
from app.models.entities import Order, OrderItem, Product
from tests.conftest import bearer, promote, register

PASSWORD = "correct-horse-battery"


def product_body(**overrides):
    body = {
        "title": "Haier 1.5 Ton Inverter",
        "slug": "haier-15-ton-inverter",
        "brand": "Haier",
        "category": "air-conditioners",
        "price": 50000,
        "stock": 4,
        "short": "Cooling for a bedroom",
        "specs": {"Type": "Inverter"},
        "active": True,
    }
    body.update(overrides)
    return body


def delivery():
    return {
        "name": "Amina Rahman",
        "email": "amina@example.com",
        "phone": "01700000000",
        "address": "12 Road, Dhanmondi, Dhaka",
        "area": "dhaka",
    }


def admin_token(client) -> str:
    created = register(client, "admin@example.com", PASSWORD, "Admin User")
    assert created.status_code == 201
    promote("admin@example.com")
    logged = client.post("/api/auth/login", json={"email": "admin@example.com", "password": PASSWORD})
    assert logged.status_code == 200
    assert logged.json()["role"] == "admin"
    return logged.json()["accessToken"]


def customer_token(client, email="amina@example.com") -> str:
    created = register(client, email, PASSWORD)
    assert created.status_code == 201
    return created.json()["accessToken"]


def add_product(client, token: str, **overrides) -> str:
    response = client.post("/api/admin/products", json=product_body(**overrides), headers=bearer(token))
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_health_ready_and_docs(client):
    assert client.get("/health").json() == {"ok": True}
    ready = client.get("/ready")
    assert ready.status_code == 200
    assert ready.json()["database"] is True
    assert client.get("/docs").status_code == 200
    assert "swagger" in client.get("/docs").text.lower()
    spec = client.get("/openapi.json")
    assert spec.status_code == 200
    paths = spec.json()["paths"]
    for path in [
        "/health",
        "/ready",
        "/api/categories",
        "/api/products",
        "/api/products/brands",
        "/api/products/{slug}",
        "/api/auth/register",
        "/api/auth/login",
        "/api/auth/refresh",
        "/api/auth/logout",
        "/api/auth/me",
        "/api/orders",
        "/api/orders/{order_id}",
        "/api/payments/ssl/ipn",
        "/api/payments/ssl/callback",
        "/api/site-appearance",
        "/api/admin/products",
        "/api/admin/products/{product_id}",
        "/api/admin/orders",
        "/api/admin/orders/{order_id}",
        "/api/admin/customers",
        "/api/admin/media",
        "/api/admin/media/{product_id}",
        "/api/admin/site-settings",
        "/api/admin/payments",
        "/api/admin/payments/{order_id}",
    ]:
        assert path in paths


def test_auth_register_login_refresh_logout_and_lockout(client):
    assert client.get("/api/auth/me").json()["user"] is None
    short = register(client, "short@example.com", "too-short")
    assert short.status_code == 400
    created = register(client, "amina@example.com", PASSWORD)
    assert created.status_code == 201
    body = created.json()
    assert body["role"] == "customer"
    assert body["accessToken"]
    assert client.get("/api/auth/me", headers=bearer(body["accessToken"])).json()["user"]["email"] == "amina@example.com"
    duplicate = register(client, "amina@example.com", PASSWORD)
    assert duplicate.status_code == 409
    bad = client.post("/api/auth/login", json={"email": "amina@example.com", "password": "wrong-password-value"})
    assert bad.status_code == 401
    assert bad.json()["error"] == "Invalid credentials"
    missing = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD})
    assert missing.status_code == 401
    refreshed = client.post("/api/auth/refresh", json={"refreshToken": body["refreshToken"]})
    assert refreshed.status_code == 200
    reused = client.post("/api/auth/refresh", json={"refreshToken": body["refreshToken"]})
    assert reused.status_code == 401
    logged = client.post("/api/auth/login", json={"email": "amina@example.com", "password": PASSWORD})
    assert logged.status_code == 200
    client.cookies.set("bird_refresh", logged.json()["refreshToken"])
    assert client.post("/api/auth/logout").json()["ok"] is True
    assert client.get("/api/auth/me").json()["user"] is None
    for _ in range(8):
        attempt = client.post("/api/auth/login", json={"email": "amina@example.com", "password": "wrong-password-value"})
        assert attempt.status_code == 401
    locked = client.post("/api/auth/login", json={"email": "amina@example.com", "password": PASSWORD})
    assert locked.status_code == 429


def test_catalog_filters_and_admin_product_rules(client):
    token = admin_token(client)
    assert client.get("/api/categories").json()["categories"][0]["slug"] == "televisions"
    empty = client.get("/api/products")
    assert empty.json()["products"] == []
    assert "s-maxage=30" in empty.headers["cache-control"]
    first = add_product(client, token)
    second = add_product(
        client,
        token,
        title="Budget Blender",
        slug="budget-blender",
        brand="Miyako",
        category="blenders",
        price=3000,
        stock=2,
    )
    listed = client.get("/api/products", params={"sort": "price-asc", "limit": 1})
    assert listed.json()["hasMore"] is True
    assert listed.json()["products"][0]["slug"] == "budget-blender"
    cooling = client.get("/api/products", params={"category": "air-conditioners", "maxPrice": 60000, "q": "Haier"})
    assert [item["id"] for item in cooling.json()["products"]] == [first]
    brands = client.get("/api/products/brands", params={"category": "blenders"})
    assert brands.json()["brands"] == ["Miyako"]
    page = client.get("/api/products/budget-blender")
    assert page.json()["price"] == 3000
    assert client.get("/api/products/missing-product").status_code == 404
    blocked = client.post("/api/admin/products", json=product_body(slug="singer-tv", brand="Singer", title="Singer Television"), headers=bearer(token))
    assert blocked.status_code == 400
    inactive = client.post(
        "/api/admin/products",
        json=product_body(slug="hidden-fan", title="Hidden Fan", category="fans", active=False, price=0),
        headers=bearer(token),
    )
    assert inactive.status_code == 201
    assert client.get("/api/products/hidden-fan").status_code == 404
    customer = customer_token(client)
    assert client.get("/api/admin/products", headers=bearer(customer)).status_code == 403
    client.cookies.clear()
    assert client.get("/api/admin/products").status_code == 401
    updated = client.patch(
        f"/api/admin/products/{first}",
        json=product_body(price=45000, stock=3),
        headers=bearer(token),
    )
    assert updated.status_code == 200
    assert client.get("/api/products/haier-15-ton-inverter").json()["price"] == 45000
    media_denied = client.patch(
        f"/api/admin/media/{second}",
        json={"imageUrl": "https://cdn.example.com/blender.jpg", "rightsConfirmed": False},
        headers=bearer(token),
    )
    assert media_denied.status_code == 400
    media = client.patch(
        f"/api/admin/media/{second}",
        json={"imageUrl": "https://cdn.example.com/blender.jpg", "rightsConfirmed": True},
        headers=bearer(token),
    )
    assert media.status_code == 200
    found = client.get("/api/admin/media", params={"q": "blender"}, headers=bearer(token))
    assert found.json()["products"][0]["image"] == "https://cdn.example.com/blender.jpg"
    settings = client.patch(
        "/api/admin/site-settings",
        json={"presentation": {"announcement": "Eid hours"}},
        headers=bearer(token),
    )
    assert settings.status_code == 200
    assert client.get("/api/site-appearance").json()["presentation"]["announcement"] == "Eid hours"
    assert client.get("/api/admin/site-settings", headers=bearer(token)).json()["presentation"]["announcement"] == "Eid hours"
    customers = client.get("/api/admin/customers", headers=bearer(token))
    assert any(row["email"] == "amina@example.com" for row in customers.json()["customers"])


def test_checkout_stock_idempotency_and_order_access(client):
    token = admin_token(client)
    product_id = add_product(client, token, stock=2, price=1000)
    buyer = customer_token(client)
    other = customer_token(client, "other@example.com")
    payload = {"items": [{"id": product_id, "quantity": 2}], "paymentMethod": "cod", "delivery": delivery()}
    client.cookies.clear()
    denied = client.post("/api/orders", json=payload)
    assert denied.status_code == 401
    first = client.post("/api/orders", json=payload, headers={**bearer(buyer), "Idempotency-Key": "cart-1"})
    assert first.status_code == 201, first.text
    assert first.json()["status"] == "pending"
    assert first.headers["cache-control"] == "no-store"
    again = client.post("/api/orders", json=payload, headers={**bearer(buyer), "Idempotency-Key": "cart-1"})
    assert again.json()["orderId"] == first.json()["orderId"]
    assert client.get(f"/api/products/{product_body()['slug']}").json()["stock"] == 0
    sold_out = client.post(
        "/api/orders",
        json={"items": [{"id": product_id, "quantity": 1}], "paymentMethod": "cod", "delivery": delivery()},
        headers=bearer(buyer),
    )
    assert sold_out.status_code == 400
    orders = client.get("/api/orders", headers=bearer(buyer))
    assert orders.json()["orders"][0]["total_bdt"] == 2080
    detail = client.get(f"/api/orders/{first.json()['orderId']}", headers=bearer(buyer))
    assert detail.json()["items"][0]["unitPrice"] == 1000
    assert detail.json()["shipping_bdt"] == 80
    hidden = client.get(f"/api/orders/{first.json()['orderId']}", headers=bearer(other))
    assert hidden.status_code == 404
    card = client.post(
        "/api/orders",
        json={"items": [{"id": product_id, "quantity": 1}], "paymentMethod": "sslcommerz", "delivery": delivery()},
        headers=bearer(buyer),
    )
    assert card.status_code == 503
    bad_cart = client.post("/api/orders", json={"items": [], "paymentMethod": "cod", "delivery": delivery()}, headers=bearer(buyer))
    assert bad_cart.status_code == 400


def test_order_transitions_cancel_cod_and_webhook(client):
    token = admin_token(client)
    product_id = add_product(client, token, stock=5, price=150)
    buyer = customer_token(client)
    placed = client.post(
        "/api/orders",
        json={"items": [{"id": product_id, "quantity": 2}], "paymentMethod": "cod", "delivery": delivery()},
        headers=bearer(buyer),
    )
    order_id = placed.json()["orderId"]
    assert client.patch(f"/api/admin/orders/{order_id}", json={"status": "delivered"}, headers=bearer(token)).status_code == 400
    assert client.patch(f"/api/admin/orders/{order_id}", json={"status": "processing"}, headers=bearer(token)).status_code == 200
    assert client.patch(f"/api/admin/orders/{order_id}", json={"status": "shipped"}, headers=bearer(token)).status_code == 200
    assert client.patch(f"/api/admin/orders/{order_id}", json={"status": "delivered"}, headers=bearer(token)).status_code == 200
    early = client.patch(
        f"/api/admin/payments/{order_id}",
        json={"action": "collect_cod", "amount": 100, "courierReference": "DHK-1"},
        headers=bearer(token),
    )
    assert early.status_code == 400
    collected = client.patch(
        f"/api/admin/payments/{order_id}",
        json={"action": "collect_cod", "amount": 380, "courierReference": "DHK-1"},
        headers=bearer(token),
    )
    assert collected.status_code == 200
    assert collected.json()["payment_status"] == "paid"
    payments = client.get("/api/admin/payments", headers=bearer(token))
    assert payments.json()["payments"][0]["payment_status"] == "paid"
    again = client.patch(
        f"/api/admin/payments/{order_id}",
        json={"action": "collect_cod", "amount": 380, "courierReference": "DHK-1"},
        headers=bearer(token),
    )
    assert again.status_code == 400

    second = add_product(client, token, title="Desk Fan", slug="desk-fan", category="fans", price=2000, stock=3)
    cancel_order = client.post(
        "/api/orders",
        json={"items": [{"id": second, "quantity": 1}], "paymentMethod": "cod", "delivery": delivery()},
        headers=bearer(buyer),
    )
    cancel_id = cancel_order.json()["orderId"]
    cancelled = client.patch(f"/api/admin/orders/{cancel_id}", json={"status": "cancelled"}, headers=bearer(token))
    assert cancelled.status_code == 200
    assert client.get("/api/products/desk-fan").json()["stock"] == 3

    card_id = _insert_card_order(uuid.UUID(product_id), uuid.UUID(buyer and _user_id(buyer)))
    rejected = client.post(
        "/api/payments/ssl/ipn",
        json={"tran_id": card_id, "status": "VALID", "amount": "150.00", "currency": "BDT"},
    )
    assert rejected.status_code == 403
    wrong = client.post(
        "/api/payments/ssl/ipn",
        json={"tran_id": card_id, "status": "VALID", "amount": "10.00", "currency": "BDT"},
        headers={"X-SSL-Token": "test-webhook-token"},
    )
    assert wrong.status_code == 400
    paid = client.post(
        "/api/payments/ssl/ipn",
        json={"tran_id": card_id, "status": "VALID", "amount": "150.00", "currency": "BDT"},
        headers={"X-SSL-Token": "test-webhook-token"},
    )
    assert paid.status_code == 200
    assert paid.json()["status"] == "paid"
    repeat = client.post(
        "/api/payments/ssl/ipn",
        json={"tran_id": card_id, "status": "VALID", "amount": "150.00", "currency": "BDT"},
        headers={"X-SSL-Token": "test-webhook-token"},
    )
    assert repeat.status_code == 200
    assert client.get("/api/payments/ssl/callback").json()["ok"] is True
    blocked = client.patch(f"/api/admin/orders/{card_id}", json={"status": "cancelled"}, headers=bearer(token))
    assert blocked.status_code == 400


def test_checkout_requires_shipping_fees(client):
    from app.core.config import get_settings

    token = admin_token(client)
    product_id = add_product(client, token, stock=2)
    buyer = customer_token(client, "ship@example.com")
    settings = get_settings()
    previous = (settings.shipping_dhaka_bdt, settings.shipping_outside_bdt)
    settings.shipping_dhaka_bdt = None
    settings.shipping_outside_bdt = None
    try:
        response = client.post(
            "/api/orders",
            json={"items": [{"id": product_id, "quantity": 1}], "paymentMethod": "cod", "delivery": delivery()},
            headers=bearer(buyer),
        )
        assert response.status_code == 503
        assert client.get(f"/api/products/{product_body()['slug']}").json()["stock"] == 2
    finally:
        settings.shipping_dhaka_bdt, settings.shipping_outside_bdt = previous


def _user_id(token: str) -> str:
    import jwt

    return jwt.decode(token, "test-secret-key-must-be-32-characters", algorithms=["HS256"])["sub"]


def _insert_card_order(product_id: uuid.UUID, user_id: uuid.UUID) -> str:
    session = SessionLocal()
    try:
        order = Order(
            user_id=user_id,
            subtotal_bdt=150,
            shipping_bdt=0,
            total_bdt=150,
            shipping_name="Amina Rahman",
            shipping_email="amina@example.com",
            shipping_phone="01700000000",
            shipping_address="12 Road, Dhanmondi, Dhaka",
            shipping_area="dhaka",
            payment_method="sslcommerz",
            payment_status="unpaid",
            status="pending_payment",
            created_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )
        session.add(order)
        session.flush()
        product = session.get(Product, product_id)
        assert product is not None
        session.add(
            OrderItem(
                order_id=order.id,
                product_id=product.id,
                product_title=product.title,
                unit_price_bdt=150,
                quantity=1,
            )
        )
        session.commit()
        return str(order.id)
    finally:
        session.close()


def test_photo_upload_stores_on_neon(client, monkeypatch) -> None:
    from app.core.config import get_settings

    token = admin_token(client)
    settings = get_settings()
    monkeypatch.setattr(settings, "aws_access_key_id", "")
    unconfigured = client.post(
        "/api/admin/media/uploads",
        files={"file": ("photo.jpg", b"\xff\xd8\xff" + b"x" * 20, "image/jpeg")},
        headers=bearer(token),
    )
    assert unconfigured.status_code == 503
    monkeypatch.setattr(settings, "aws_endpoint_url_s3", "https://storage.example.test")
    monkeypatch.setattr(settings, "aws_access_key_id", "access-key")
    monkeypatch.setattr(settings, "aws_secret_access_key", "secret-key-value")
    monkeypatch.setattr(settings, "aws_region", "ap-southeast-1")
    monkeypatch.setattr(settings, "aws_bucket", "assets")

    class _Response:
        status = 200

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self):
            return b""

    captured: dict[str, object] = {}

    def fake_urlopen(request, timeout=60):
        captured["url"] = request.full_url
        captured["method"] = request.method
        captured["body"] = request.data
        captured["authorization"] = request.headers["Authorization"]
        return _Response()

    monkeypatch.setattr("app.services.storage.urlopen", fake_urlopen)
    rejected = client.post(
        "/api/admin/media/uploads",
        files={"file": ("photo.gif", b"GIF89a", "image/gif")},
        headers=bearer(token),
    )
    assert rejected.status_code == 400
    payload = b"RIFF" + b"x" * 20
    created = client.post(
        "/api/admin/media/uploads",
        files={"file": ("photo.webp", payload, "image/webp")},
        headers=bearer(token),
    )
    assert created.status_code == 201
    body = created.json()
    assert body["publicUrl"].startswith("https://storage.example.test/assets/products/")
    assert body["publicUrl"].endswith(".webp")
    assert captured["method"] == "PUT"
    assert str(captured["url"]).startswith("https://storage.example.test/assets/products/")
    assert captured["body"] == payload
    assert "Credential=access-key/" in str(captured["authorization"])
    client.cookies.clear()
    assert client.post(
        "/api/admin/media/uploads",
        files={"file": ("photo.webp", payload, "image/webp")},
    ).status_code == 401
