"""Create a local admin and a few sellable products for storefront development."""
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from app.bootstrap import init_database
from app.core.security import password_hasher
from app.db.session import SessionLocal
from app.models.entities import Product, User

ADMIN_EMAIL = "dev-admin@bird.test"
ADMIN_PASSWORD = "correct-horse-battery"
PRODUCTS = [
    ("walton-32-smart-tv", "Walton 32 inch Smart TV", "Walton", "televisions", 24000, 6, "HD smart TV for a bedroom"),
    ("haier-inverter-ac", "Haier 1.5 Ton Inverter AC", "Haier", "air-conditioners", 62000, 4, "Inverter split AC"),
    ("samsung-front-loader", "Samsung 8kg Front Loader", "Samsung", "washing-machines", 54000, 3, "Front load washer"),
    ("miyako-blender", "Miyako Blender", "Miyako", "blenders", 3500, 12, "Everyday blender"),
]


def main() -> None:
    init_database()
    session = SessionLocal()
    try:
        admin = session.scalar(select(User).where(User.email == ADMIN_EMAIL))
        if admin is None:
            session.add(User(
                id=uuid.uuid4(),
                full_name="Dev Admin",
                email=ADMIN_EMAIL,
                password_hash=password_hasher.hash(ADMIN_PASSWORD),
                role="admin",
                active=True,
            ))
        for slug, title, brand, category, price, stock, short in PRODUCTS:
            if session.scalar(select(Product).where(Product.slug == slug)):
                continue
            session.add(Product(
                slug=slug,
                title=title,
                brand=brand,
                category_slug=category,
                price_bdt=price,
                stock=stock,
                active=True,
                featured=True,
                short_description=short,
                emoji="📦",
                accent="#e3edf2",
                specifications={},
            ))
        session.commit()
        print(f"Dev admin: {ADMIN_EMAIL}")
    finally:
        session.close()


if __name__ == "__main__":
    main()
