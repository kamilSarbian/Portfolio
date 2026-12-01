from io import BytesIO

import pytest
from PIL import Image, ImageFile
from services.image_safety import InvalidImageError, open_image


def _image_bytes(image_format: str, size: tuple[int, int] = (32, 24)) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, color=(200, 80, 40)).save(buffer, format=image_format)
    return buffer.getvalue()


@pytest.mark.parametrize("image_format", ["JPEG", "PNG", "WEBP"])
def test_open_image_accepts_allowed_formats(image_format):
    image = open_image(_image_bytes(image_format))

    assert image.format == image_format
    assert image.size == (32, 24)


@pytest.mark.parametrize("image_format", ["GIF", "TIFF", "BMP"])
def test_open_image_rejects_valid_images_in_other_formats(image_format):
    with pytest.raises(InvalidImageError):
        open_image(_image_bytes(image_format))


def test_open_image_rejects_non_image_bytes():
    with pytest.raises(InvalidImageError):
        open_image(b"definitely not an image")


def test_open_image_rejects_oversized_images_before_decoding_pixels(monkeypatch):
    def fail_if_decoded(self):
        raise AssertionError("pixel data must not be decoded")

    data = _image_bytes("PNG", size=(100, 100))
    monkeypatch.setattr(ImageFile.ImageFile, "load", fail_if_decoded)

    with pytest.raises(InvalidImageError):
        open_image(data, max_pixels=5_000)


def test_open_image_uses_jpeg_draft_to_reduce_decoded_size():
    image = open_image(_image_bytes("JPEG", size=(2000, 1600)), draft_size=(256, 256))

    assert image.size == (500, 400)
