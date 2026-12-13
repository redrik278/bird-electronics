import time
from typing import Any


class MemoryCache:
    """Per-isolate TTL cache. Workers do not share it. PostgreSQL stays the source of truth."""

    def __init__(self) -> None:
        self._items: dict[str, tuple[float, Any]] = {}

    def get(self, key: str) -> Any | None:
        found = self._items.get(key)
        if found is None:
            return None
        expires_at, value = found
        if expires_at < time.monotonic():
            self._items.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any, ttl_seconds: int) -> None:
        self._items[key] = (time.monotonic() + ttl_seconds, value)

    def invalidate(self, prefix: str) -> None:
        for key in [name for name in self._items if name.startswith(prefix)]:
            self._items.pop(key, None)

    def clear(self) -> None:
        self._items.clear()


cache = MemoryCache()
