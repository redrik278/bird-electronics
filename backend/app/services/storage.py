import hashlib
import hmac
from datetime import UTC, datetime
from urllib.parse import quote
from uuid import uuid4

from app.core.config import Settings
from app.core.errors import AppError

_CONTENT_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
_MAX_BYTES = 8 * 1024 * 1024


class ObjectStorage:
    """Short-lived upload URLs for Cloudflare R2. The browser sends the file directly."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def upload_ticket(self, content_type: str, content_length: int) -> dict:
        if not self.settings.r2_configured:
            raise AppError("Photo storage is not configured.", 503)
        extension = _CONTENT_TYPES.get(content_type)
        if extension is None or not 1 <= content_length <= _MAX_BYTES:
            raise AppError("Use a JPEG, PNG, or WebP image up to 8 MB.", 400)
        key = f"products/{uuid4()}.{extension}"
        upload_url = presign_put(
            account_id=self.settings.r2_account_id,
            access_key=self.settings.r2_access_key_id,
            secret_key=self.settings.r2_secret_access_key,
            bucket=self.settings.r2_bucket,
            key=key,
            content_type=content_type,
        )
        public = self.settings.r2_public_base_url.rstrip("/")
        return {
            "method": "PUT",
            "uploadUrl": upload_url,
            "publicUrl": f"{public}/{key}",
            "headers": {"Content-Type": content_type},
        }


def presign_put(
    *,
    account_id: str,
    access_key: str,
    secret_key: str,
    bucket: str,
    key: str,
    content_type: str,
    expires: int = 120,
    now: datetime | None = None,
) -> str:
    moment = now or datetime.now(UTC)
    amz_date = moment.strftime("%Y%m%dT%H%M%SZ")
    datestamp = moment.strftime("%Y%m%d")
    host = f"{account_id}.r2.cloudflarestorage.com"
    credential = f"{access_key}/{datestamp}/auto/s3/aws4_request"
    scope = f"{datestamp}/auto/s3/aws4_request"
    signed_headers = "content-type;host"
    query = {
        "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
        "X-Amz-Credential": credential,
        "X-Amz-Date": amz_date,
        "X-Amz-Expires": str(expires),
        "X-Amz-SignedHeaders": signed_headers,
    }
    canonical_query = "&".join(
        f"{_aws_quote(name)}={_aws_quote(query[name])}" for name in sorted(query)
    )
    canonical_uri = "/" + "/".join(_aws_quote(part) for part in (bucket, *key.split("/")))
    canonical_headers = f"content-type:{content_type}\nhost:{host}\n"
    canonical_request = "\n".join(
        [
            "PUT",
            canonical_uri,
            canonical_query,
            canonical_headers,
            signed_headers,
            "UNSIGNED-PAYLOAD",
        ]
    )
    string_to_sign = "\n".join(
        [
            "AWS4-HMAC-SHA256",
            amz_date,
            scope,
            hashlib.sha256(canonical_request.encode()).hexdigest(),
        ]
    )
    signing_key = _signing_key(secret_key, datestamp)
    signature = hmac.new(signing_key, string_to_sign.encode(), hashlib.sha256).hexdigest()
    return f"https://{host}{canonical_uri}?{canonical_query}&X-Amz-Signature={signature}"


def _aws_quote(value: str) -> str:
    return quote(value, safe="-_.~")


def _signing_key(secret: str, datestamp: str) -> bytes:
    date_key = hmac.new(f"AWS4{secret}".encode(), datestamp.encode(), hashlib.sha256).digest()
    region_key = hmac.new(date_key, b"auto", hashlib.sha256).digest()
    service_key = hmac.new(region_key, b"s3", hashlib.sha256).digest()
    return hmac.new(service_key, b"aws4_request", hashlib.sha256).digest()
