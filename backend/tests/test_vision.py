from io import BytesIO

import pytest
from core.concurrency import BoundedWorkers
from core.errors import register_error_handlers
from core.rate_limit import upload_rate_limit
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
from routers import vision as vision_module
from services.image_safety import InvalidImageError


def _png_bytes() -> bytes:
    buffer = BytesIO()
    Image.new("RGB", (16, 16), color=(10, 120, 200)).save(buffer, format="PNG")
    return buffer.getvalue()


PNG_BYTES = _png_bytes()


class FakeClassifier:
    def __init__(self, error: Exception | None = None) -> None:
        self.error = error
        self.calls: list[list[str]] = []

    def classify_bytes(self, data, labels, top_k, min_score):
        if self.error is not None:
            raise self.error
        self.calls.append(list(labels))
        return {"predictions": [{"label": labels[0], "score": 0.9}], "unknown": False}


@pytest.fixture
def fake_classifier(monkeypatch) -> FakeClassifier:
    classifier = FakeClassifier()
    monkeypatch.setattr(vision_module, "get_classifier", lambda: classifier)
    return classifier


def _client() -> TestClient:
    app = FastAPI()
    register_error_handlers(app)
    app.dependency_overrides[upload_rate_limit] = lambda: None
    app.include_router(vision_module.router)
    return TestClient(app)


def _classify(client: TestClient, params: dict[str, str]):
    return client.post(
        "/backend/ml/classify",
        params=params,
        files={"file": ("image.png", PNG_BYTES, "image/png")},
    )


def test_manual_mode_classifies_with_the_submitted_labels(fake_classifier):
    response = _classify(_client(), {"smart": "false", "labels": "cat, dog"})

    assert response.status_code == 200
    body = response.json()
    assert fake_classifier.calls == [["cat", "dog"]]
    assert body["smart"] is False
    assert body["labels_count"] == 2
    assert body["predictions"][0]["label"] == "cat"


def test_smart_mode_is_the_default_and_ignores_manual_labels(fake_classifier):
    response = _classify(_client(), {"labels": "cat"})

    assert response.status_code == 200
    assert response.json()["smart"] is True
    assert fake_classifier.calls == [list(vision_module.SMART_CLASSIFY_LABELS)]


def test_examples_expose_presets_with_label_lists():
    response = _client().get("/backend/ml/examples")

    assert response.status_code == 200
    presets = response.json()["presets"]
    assert {"smart", "travel", "pets", "food", "nature"} <= {preset["id"] for preset in presets}
    assert all(isinstance(preset["labels"], list) and preset["labels"] for preset in presets)


@pytest.mark.parametrize(
    "labels",
    [
        ",".join(f"label{i}" for i in range(vision_module.MAX_MANUAL_LABELS + 1)),
        "cat," + "x" * (vision_module.MAX_LABEL_LENGTH + 1),
    ],
)
def test_manual_label_limits_are_enforced_before_inference(fake_classifier, labels):
    response = _classify(_client(), {"smart": "false", "labels": labels})

    assert response.status_code == 422
    assert response.json()["error_code"] == "labels_limit_exceeded"
    assert fake_classifier.calls == []


def test_unreadable_image_returns_invalid_image(monkeypatch):
    classifier = FakeClassifier(error=InvalidImageError("unreadable"))
    monkeypatch.setattr(vision_module, "get_classifier", lambda: classifier)

    response = _classify(_client(), {"smart": "false", "labels": "cat"})

    assert response.status_code == 400
    assert response.json()["error_code"] == "invalid_image"


def test_busy_classifier_returns_server_busy_with_retry_after(monkeypatch, fake_classifier):
    workers = BoundedWorkers(limit=1, wait_timeout_s=0.01)
    monkeypatch.setattr(vision_module, "ml_workers", workers)
    assert workers._slots.acquire(timeout=1)
    try:
        response = _classify(_client(), {"smart": "false", "labels": "cat"})
    finally:
        workers._slots.release()

    assert response.status_code == 503
    assert response.json()["error_code"] == "server_busy"
    assert response.headers["retry-after"] == str(vision_module.BUSY_RETRY_AFTER_S)
    assert fake_classifier.calls == []
