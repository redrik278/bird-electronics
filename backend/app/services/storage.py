import hashlib
import hmac
from datetime import UTC, datetime
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen
from uuid import uuid4

from app.core.config import Settings
from app.core.errors import AppError

_CONTENT_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
_MAX_BYTES = 4 * 1024 * 1024


class ObjectStorage:
    """Uploads bytes to the public Neon Object Storage bucket. The storefront only displays the HTTPS address."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def upload(self, content_type: str, body: bytes) -> dict:
        if not self.settings.storage_configured:
            raise AppError("Photo storage is not configured.", 503)
        extension = _CONTENT_TYPES.get(content_type)
        if extension is None or not 1 <= len(body) <= _MAX_BYTES:
            raise AppError("Use a JPEG, PNG, or WebP image up to 4 MB.", 400)
        key = f"products/{uuid4()}.{extension}"
        self.put_object(key, body, content_type)
        return {"publicUrl": self.public_url(key)}

    def put_object(self, key: str, body: bytes, content_type: str) -> None:
        if not self.settings.storage_configured:
            raise AppError("Photo storage is not configured.", 503)
        endpoint = self.settings.aws_endpoint_url_s3.rstrip("/")
        host = urlparse(endpoint).netloc
        bucket = self.settings.aws_bucket.strip("/")
        moment = datetime.now(UTC)
        amz_date = moment.strftime("%Y%m%dT%H%M%SZ")
        datestamp = moment.strftime("%Y%m%d")
        payload_hash = hashlib.sha256(body).hexdigest()
        canonical_uri = "/" + "/".join(quote(part, safe="-_.~") for part in (bucket, *key.split("/")))
        signed_headers = "content-type;host;x-amz-content-sha256;x-amz-date"
        canonical_headers = (
            f"content-type:{content_type}\n"
            f"host:{host}\n"
            f"x-amz-content-sha256:{payload_hash}\n"
            f"x-amz-date:{amz_date}\n"
        )
        canonical_request = "\n".join(
            ["PUT", canonical_uri, "", canonical_headers, signed_headers, payload_hash]
        )
        scope = f"{datestamp}/{self.settings.aws_region}/s3/aws4_request"
        string_to_sign = "\n".join(
            [
                "AWS4-HMAC-SHA256",
                amz_date,
                scope,
                hashlib.sha256(canonical_request.encode()).hexdigest(),
            ]
        )
        signature = hmac.new(
            _signing_key(self.settings.aws_secret_access_key, datestamp, self.settings.aws_region),
            string_to_sign.encode(),
            hashlib.sha256,
        ).hexdigest()
        authorization = (
            "AWS4-HMAC-SHA256 "
            f"Credential={self.settings.aws_access_key_id}/{scope}, "
            f"SignedHeaders={signed_headers}, Signature={signature}"
        )
        request = Request(
            f"{endpoint}{canonical_uri}",
            data=body,
            method="PUT",
            headers={
                "Content-Type": content_type,
                "Host": host,
                "x-amz-content-sha256": payload_hash,
                "x-amz-date": amz_date,
                "Authorization": authorization,
            },
        )
        try:
            with urlopen(request, timeout=60) as response:
                if response.status >= 300:
                    raise AppError("Photo storage rejected the file.", 502)
        except HTTPError as error:
            raise AppError("Photo storage rejected the file.", 502) from error
        except URLError as error:
            raise AppError("Photo storage could not be reached.", 502) from error

    def public_url(self, key: str) -> str:
        endpoint = self.settings.aws_endpoint_url_s3.rstrip("/")
        bucket = self.settings.aws_bucket.strip("/")
        return f"{endpoint}/{bucket}/{key}"


def _signing_key(secret: str, datestamp: str, region: str) -> bytes:
    date_key = hmac.new(f"AWS4{secret}".encode(), datestamp.encode(), hashlib.sha256).digest()
    region_key = hmac.new(date_key, region.encode(), hashlib.sha256).digest()
    service_key = hmac.new(region_key, b"s3", hashlib.sha256).digest()
    return hmac.new(service_key, b"aws4_request", hashlib.sha256).digest()
