"""Upload storefront images from backup/frontend-public into the public assets bucket."""

from pathlib import Path

from app.core.config import get_settings
from app.services.storage import ObjectStorage

ROOT = Path(__file__).resolve().parents[2] / "backup" / "frontend-public"
TYPES = {
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
}


def main() -> None:
    storage = ObjectStorage(get_settings())
    files = sorted(path for path in ROOT.rglob("*") if path.is_file() and path.suffix.lower() in TYPES)
    for path in files:
        key = path.relative_to(ROOT).as_posix()
        storage.put_object(key, path.read_bytes(), TYPES[path.suffix.lower()])
    print(f"uploaded {len(files)} files")
    if files:
        print(storage.public_url(files[0].relative_to(ROOT).as_posix()))


if __name__ == "__main__":
    main()
