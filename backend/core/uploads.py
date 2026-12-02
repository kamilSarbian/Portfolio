from __future__ import annotations

from fastapi import UploadFile

from .config import settings
from .errors import ApiError, ErrorCode


class UploadTooLargeError(ValueError):
    """Raised when an uploaded file exceeds the configured byte limit."""


async def read_upload_limited(upload: UploadFile, max_bytes: int) -> bytes:
    """Read an uploaded file while enforcing a strict byte limit.

    Args:
        upload: FastAPI upload object to read.
        max_bytes: Maximum accepted payload size in bytes.

    Returns:
        Uploaded file contents.

    Raises:
        UploadTooLargeError: If the upload is larger than ``max_bytes``.
    """

    data = await upload.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise UploadTooLargeError("Uploaded file exceeds the configured size limit.")
    return data


async def read_validated_image(upload: UploadFile) -> bytes:
    """Return image upload bytes after the checks shared by all image endpoints.

    The declared content type must be on the allowlist and the file must fit the
    configured size limit. The real image format is checked later, when decoding.

    Raises:
        ApiError: 415 for an unsupported content type, 413 for an oversized file.
    """

    if upload.content_type not in settings.allowed_mime:
        raise ApiError(
            status_code=415,
            error_code=ErrorCode.UNSUPPORTED_FILE_TYPE,
            detail="Unsupported file type.",
        )

    try:
        return await read_upload_limited(upload, settings.max_upload_mb * 1024 * 1024)
    except UploadTooLargeError as exc:
        raise ApiError(
            status_code=413,
            error_code=ErrorCode.FILE_TOO_LARGE,
            detail="File too large.",
        ) from exc
