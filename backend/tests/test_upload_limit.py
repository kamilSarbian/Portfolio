import asyncio

from core.errors import register_error_handlers
from core.upload_limit import UploadSizeLimitMiddleware
from fastapi import FastAPI, File, UploadFile
from fastapi.testclient import TestClient

LIMIT = 1024
BOUNDARY = "portfolio-test-boundary"


def _make_client() -> tuple[TestClient, list[str]]:
    app = FastAPI()
    register_error_handlers(app)
    app.add_middleware(UploadSizeLimitMiddleware, max_body_bytes=LIMIT, path_prefixes=("/upload",))
    calls: list[str] = []

    @app.post("/upload")
    async def upload(file: UploadFile = File(...)) -> dict[str, int]:
        calls.append(file.filename or "")
        return {"size": len(await file.read())}

    @app.post("/other")
    async def other(file: UploadFile = File(...)) -> dict[str, int]:
        return {"size": len(await file.read())}

    return TestClient(app), calls


def _streamed_multipart(payload_size: int):
    yield (
        f"--{BOUNDARY}\r\n"
        'Content-Disposition: form-data; name="file"; filename="a.png"\r\n'
        "Content-Type: image/png\r\n\r\n"
    ).encode()
    for _ in range(payload_size // 512):
        yield b"x" * 512
    yield f"\r\n--{BOUNDARY}--\r\n".encode()


def test_declared_oversized_body_is_rejected_before_the_endpoint_runs():
    client, calls = _make_client()

    response = client.post("/upload", files={"file": ("a.png", b"x" * 4096, "image/png")})

    assert response.status_code == 413
    assert response.json() == {"error_code": "file_too_large", "detail": "File too large."}
    assert calls == []


def test_streamed_oversized_body_is_stopped_while_it_is_read():
    client, calls = _make_client()

    response = client.post(
        "/upload",
        content=_streamed_multipart(payload_size=4096),
        headers={"Content-Type": f"multipart/form-data; boundary={BOUNDARY}"},
    )

    assert response.status_code == 413
    assert response.json()["error_code"] == "file_too_large"
    assert calls == []


def test_body_within_the_limit_reaches_the_endpoint():
    client, calls = _make_client()

    response = client.post("/upload", files={"file": ("a.png", b"x" * 100, "image/png")})

    assert response.status_code == 200
    assert response.json() == {"size": 100}
    assert calls == ["a.png"]


def _run_middleware_directly(declared_length: int, chunks: list[bytes]) -> tuple[int, int, int]:
    """Call the middleware as raw ASGI and report status, receive calls, and unread chunks."""

    pending = list(chunks)
    receive_calls = 0
    sent: list[dict] = []

    async def receive() -> dict:
        nonlocal receive_calls
        receive_calls += 1
        chunk = pending.pop(0) if pending else b""
        return {"type": "http.request", "body": chunk, "more_body": bool(pending)}

    async def send(message: dict) -> None:
        sent.append(message)

    async def app(_scope, _receive, _send) -> None:
        raise AssertionError("the endpoint must not run for an oversized body")

    middleware = UploadSizeLimitMiddleware(app, max_body_bytes=LIMIT, path_prefixes=("/upload",))
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/upload",
        "headers": [(b"content-length", str(declared_length).encode())],
    }
    asyncio.run(middleware(scope, receive, send))
    status = next(message["status"] for message in sent if message["type"] == "http.response.start")
    return status, receive_calls, len(pending)


def test_body_slightly_over_the_limit_is_drained_before_the_413():
    status, receive_calls, unread = _run_middleware_directly(2 * LIMIT, [b"x" * 512] * 4)

    assert status == 413
    assert receive_calls == 4
    assert unread == 0


def test_body_far_over_the_limit_is_rejected_without_reading_it():
    status, receive_calls, unread = _run_middleware_directly(10 * LIMIT, [b"x" * 512] * 20)

    assert status == 413
    assert receive_calls == 0
    assert unread == 20


def test_paths_outside_the_prefixes_are_not_limited():
    client, _calls = _make_client()

    response = client.post("/other", files={"file": ("a.png", b"x" * 4096, "image/png")})

    assert response.status_code == 200
    assert response.json() == {"size": 4096}
