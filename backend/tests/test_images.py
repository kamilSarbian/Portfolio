from io import BytesIO

from core.concurrency import BoundedWorkers
from core.errors import register_error_handlers
from core.rate_limit import upload_rate_limit
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
from routers import images as images_module


def _image_bytes(image_format: str, size: tuple[int, int] = (800, 400)) -> bytes:
    buffer = BytesIO()
    Image.new("RGB", size, color=(30, 160, 90)).save(buffer, format=image_format)
    return buffer.getvalue()


def _client() -> TestClient:
    app = FastAPI()
    register_error_handlers(app)
    app.dependency_overrides[upload_rate_limit] = lambda: None
    app.include_router(images_module.router)
    return TestClient(app)


def test_process_returns_a_resized_rotated_png():
    response = _client().post(
        "/backend/image/process",
        files={"file": ("photo.jpg", _image_bytes("JPEG"), "image/jpeg")},
        data={"size": "S", "grayscale": "true", "rotate": "90"},
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    result = Image.open(BytesIO(response.content))
    assert result.format == "PNG"
    assert result.size == (160, 320)


def test_real_format_is_checked_instead_of_the_declared_content_type():
    response = _client().post(
        "/backend/image/process",
        files={"file": ("disguised.png", _image_bytes("GIF"), "image/png")},
    )

    assert response.status_code == 400
    assert response.json()["error_code"] == "invalid_image"


def test_busy_image_workers_return_server_busy(monkeypatch):
    workers = BoundedWorkers(limit=1, wait_timeout_s=0.01)
    monkeypatch.setattr(images_module, "image_workers", workers)
    assert workers._slots.acquire(timeout=1)
    try:
        response = _client().post(
            "/backend/image/process",
            files={"file": ("photo.jpg", _image_bytes("JPEG"), "image/jpeg")},
        )
    finally:
        workers._slots.release()

    assert response.status_code == 503
    assert response.json()["error_code"] == "server_busy"
    assert response.headers["retry-after"] == str(images_module.BUSY_RETRY_AFTER_S)
