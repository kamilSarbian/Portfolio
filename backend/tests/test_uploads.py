import asyncio
from io import BytesIO

import pytest
from core.config import settings
from core.errors import ApiError
from core.uploads import UploadTooLargeError, read_upload_limited, read_validated_image
from fastapi import UploadFile
from starlette.datastructures import Headers


def _upload(content: bytes, content_type: str = "image/png") -> UploadFile:
    return UploadFile(
        filename="image.png",
        file=BytesIO(content),
        headers=Headers({"content-type": content_type}),
    )


def test_read_upload_limited_returns_content_within_limit() -> None:
    assert asyncio.run(read_upload_limited(_upload(b"abc"), max_bytes=3)) == b"abc"


def test_read_upload_limited_rejects_oversized_content() -> None:
    with pytest.raises(UploadTooLargeError):
        asyncio.run(read_upload_limited(_upload(b"abcd"), max_bytes=3))


def test_read_validated_image_returns_bytes_for_an_allowed_type() -> None:
    assert asyncio.run(read_validated_image(_upload(b"png-bytes"))) == b"png-bytes"


def test_read_validated_image_rejects_types_outside_the_allowlist() -> None:
    with pytest.raises(ApiError) as excinfo:
        asyncio.run(read_validated_image(_upload(b"text", content_type="text/plain")))

    assert excinfo.value.status_code == 415
    assert excinfo.value.error_code == "unsupported_file_type"


def test_read_validated_image_rejects_files_over_the_limit(monkeypatch) -> None:
    monkeypatch.setattr(settings, "max_upload_mb", 0)

    with pytest.raises(ApiError) as excinfo:
        asyncio.run(read_validated_image(_upload(b"x")))

    assert excinfo.value.status_code == 413
    assert excinfo.value.error_code == "file_too_large"
