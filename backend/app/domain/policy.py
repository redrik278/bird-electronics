import re

BLOCKED_BRANDS = ("singer", "rangs")
ORDER_TRANSITIONS: dict[str, set[str]] = {
    "pending": {"processing", "cancelled"},
    "pending_payment": {"cancelled"},
    "paid": {"processing"},
    "processing": {"shipped", "cancelled"},
    "shipped": {"delivered"},
    "delivered": set(),
    "cancelled": set(),
}
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
PHONE_RE = re.compile(r"^[+0-9\s-]{8,18}$")
ACCENT_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def normalize_email(value: str) -> str:
    return value.strip().lower()


def brand_allowed(name: str) -> bool:
    return re.match(r"^(singer|rangs)(?:\s|$)", name.strip(), re.IGNORECASE) is None


def can_transition(current: str, target: str) -> bool:
    return target in ORDER_TRANSITIONS.get(current, set())
