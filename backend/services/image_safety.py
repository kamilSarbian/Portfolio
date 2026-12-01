from __future__ import annotations

from io import BytesIO

from core.config import settings
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_FORMATS = ("JPEG", "PNG", "WEBP")


class InvalidImageError(ValueError):
    """Raised when uploaded bytes are not a supported image of acceptable size."""


def open_image(
    data: bytes,
    *,
    max_pixels: int | None = None,
    draft_size: tuple[int, int] | None = None,
) -> Image.Image:
    """Open an uploaded image after checking its real format and pixel count.

    Only the image header is parsed before the checks, so oversized images are
    rejected before their pixel data is decoded into memory. The format is taken
    from the file content, not from the client-supplied Content-Type.

    Args:
        data: Raw uploaded bytes.
        max_pixels: Maximum width x height; defaults to ``settings.max_image_pixels``.
        draft_size: Optional target size that lets JPEG decoding skip full resolution.

    Returns:
        A fully loaded Pillow image.

    Raises:
        InvalidImageError: If the data is not an allowed image or is too large.
    """

    limit = settings.max_image_pixels if max_pixels is None else max_pixels

    try:
        image = Image.open(BytesIO(data), formats=ALLOWED_IMAGE_FORMATS)
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as exc:
        raise InvalidImageError("Unsupported or unreadable image.") from exc

    width, height = image.size
    if width < 1 or height < 1 or width * height > limit:
        raise InvalidImageError("Image dimensions exceed the allowed limit.")

    if draft_size is not None and image.format == "JPEG":
        image.draft("RGB", draft_size)

    try:
        image.load()
    except (Image.DecompressionBombError, OSError, ValueError) as exc:
        raise InvalidImageError("Image data could not be decoded.") from exc

    return image
