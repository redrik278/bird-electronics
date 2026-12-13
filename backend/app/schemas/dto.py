import uuid

from pydantic import BaseModel, Field, field_validator, model_validator

from app.domain.categories import CATEGORY_SLUGS
from app.domain.policy import ACCENT_RE, EMAIL_RE, PHONE_RE, SLUG_RE, brand_allowed, normalize_email


class RegisterIn(BaseModel):
    name: str
    email: str
    password: str

    @model_validator(mode="after")
    def check(self) -> "RegisterIn":
        self.name = self.name.strip()
        self.email = normalize_email(self.email)
        if not 2 <= len(self.name) <= 100 or not EMAIL_RE.match(self.email) or len(self.email) > 254:
            raise ValueError("Check your name, email and password (12–128 characters).")
        if not 12 <= len(self.password) <= 128:
            raise ValueError("Check your name, email and password (12–128 characters).")
        return self


class LoginIn(BaseModel):
    email: str
    password: str


class RefreshIn(BaseModel):
    refreshToken: str | None = None


class CartItemIn(BaseModel):
    id: str
    quantity: int


class DeliveryIn(BaseModel):
    name: str
    email: str
    phone: str
    address: str
    area: str


class CheckoutIn(BaseModel):
    items: list[CartItemIn]
    paymentMethod: str
    delivery: DeliveryIn

    @model_validator(mode="after")
    def check(self) -> "CheckoutIn":
        if self.paymentMethod not in {"cod", "sslcommerz"}:
            raise ValueError("Invalid payment method")
        ids = [item.id for item in self.items]
        valid_items = (
            1 <= len(self.items) <= 40
            and len(set(ids)) == len(ids)
            and all(self._uuid(item.id) and 1 <= item.quantity <= 10 for item in self.items)
        )
        delivery = self.delivery
        name = delivery.name.strip()
        address = delivery.address.strip()
        valid_delivery = (
            2 <= len(name) <= 100
            and PHONE_RE.match(delivery.phone) is not None
            and EMAIL_RE.match(delivery.email) is not None
            and 10 <= len(address) <= 500
            and delivery.area in {"dhaka", "outside"}
        )
        if not valid_items or not valid_delivery:
            raise ValueError("Check your cart and delivery details.")
        return self

    @staticmethod
    def _uuid(value: str) -> bool:
        try:
            uuid.UUID(value)
        except ValueError:
            return False
        return True


class ProductIn(BaseModel):
    title: str
    slug: str
    brand: str
    category: str
    price: int
    stock: int
    oldPrice: int | None = None
    short: str = ""
    emoji: str = "📦"
    accent: str = "#e3edf2"
    specs: dict[str, str] = Field(default_factory=dict)
    image: str | None = None
    featured: bool = False
    active: bool = False
    badge: str | None = None

    @model_validator(mode="after")
    def check(self) -> "ProductIn":
        self.title = self.title.strip()
        self.slug = self.slug.strip()
        self.brand = self.brand.strip()
        self.category = self.category.strip()
        self.short = self.short[:500]
        self.emoji = (self.emoji or "📦")[:8]
        if self.badge:
            self.badge = self.badge[:30]
        if (
            not 3 <= len(self.title) <= 200
            or not SLUG_RE.match(self.slug)
            or len(self.slug) > 180
            or not 1 <= len(self.brand) <= 100
            or self.category not in CATEGORY_SLUGS
        ):
            raise ValueError("Invalid product fields. Check title, slug, brand, category, price and stock.")
        if not brand_allowed(self.brand):
            raise ValueError("Singer and RANGS products are excluded from Bird Electronics.")
        if not 0 <= self.price <= 99_999_999 or not 0 <= self.stock <= 1_000_000:
            raise ValueError("Invalid product fields. Check title, slug, brand, category, price and stock.")
        if self.oldPrice is not None and not 0 <= self.oldPrice <= 99_999_999:
            raise ValueError("Invalid product fields. Check title, slug, brand, category, price and stock.")
        if self.active and self.price <= 0:
            raise ValueError("A published product must have a valid Bird Electronics selling price greater than zero.")
        if len(self.specs) > 40 or any(len(key) > 60 or len(value) > 200 for key, value in self.specs.items()):
            raise ValueError("Invalid product specifications.")
        if not ACCENT_RE.match(self.accent):
            self.accent = "#e3edf2"
        image = (self.image or "").strip()
        if image and (not image.startswith("https://") or len(image) > 1000):
            raise ValueError("Image must be an authorized HTTPS URL or Bird uploaded photo.")
        self.image = image or None
        return self


class MediaIn(BaseModel):
    imageUrl: str
    rightsConfirmed: bool = False

    @field_validator("imageUrl")
    @classmethod
    def https_only(cls, value: str) -> str:
        if not value.startswith("https://") or len(value) > 1000:
            raise ValueError("Image must be an authorized HTTPS URL or Bird uploaded photo.")
        return value


class SiteSettingsIn(BaseModel):
    presentation: dict = Field(default_factory=dict)


class UploadIn(BaseModel):
    contentType: str
    contentLength: int


class OrderStatusIn(BaseModel):
    status: str


class CodCollectionIn(BaseModel):
    action: str
    amount: int
    courierReference: str

    @model_validator(mode="after")
    def check(self) -> "CodCollectionIn":
        if self.action != "collect_cod":
            raise ValueError("Unsupported payment action.")
        reference = self.courierReference.strip()
        if not 2 <= len(reference) <= 80 or self.amount < 0:
            raise ValueError("Enter the courier reference and the collected amount.")
        self.courierReference = reference
        return self


class WebhookIn(BaseModel):
    tran_id: str
    status: str
    amount: str
    currency: str = "BDT"
