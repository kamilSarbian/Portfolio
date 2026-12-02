from types import SimpleNamespace

import httpx
import pytest
from core.errors import register_error_handlers
from core.rate_limit import password_rate_limit
from fastapi import FastAPI
from fastapi.testclient import TestClient
from routers import passwords as passwords_module
from services.hibp_service import parse_range_body

# SHA-1("password") = 5BAA6 + PASSWORD_SUFFIX
PASSWORD_SUFFIX = "1E4C9B93F3F0682250B6CF8331B7EE68FD8"
PADDING_SUFFIX = "0018A45C4D1DEF81644B54AB7F969B88D65"
RANGE_BODY = f"{PASSWORD_SUFFIX}:3861493\r\n{PADDING_SUFFIX}:0\r\nnot-a-valid-line\r\n"
RealAsyncClient = httpx.AsyncClient


@pytest.fixture
def hibp(monkeypatch) -> SimpleNamespace:
    """Replace outbound HIBP calls with an in-memory transport."""

    state = SimpleNamespace(calls=[], status=200, body=RANGE_BODY)

    def handler(request: httpx.Request) -> httpx.Response:
        state.calls.append(request)
        return httpx.Response(state.status, text=state.body)

    transport = httpx.MockTransport(handler)
    monkeypatch.setattr(
        passwords_module.httpx,
        "AsyncClient",
        lambda **kwargs: RealAsyncClient(transport=transport, **kwargs),
    )
    return state


def _app() -> FastAPI:
    app = FastAPI()
    register_error_handlers(app)
    app.dependency_overrides[password_rate_limit] = lambda: None
    app.include_router(passwords_module.router)
    return app


def test_range_returns_suffix_counts_including_padding(hibp):
    response = TestClient(_app()).get("/backend/password/range/5baa6")

    assert response.status_code == 200
    assert response.json() == {
        "prefix": "5BAA6",
        "suffixes": {PASSWORD_SUFFIX: 3861493, PADDING_SUFFIX: 0},
    }
    upstream = hibp.calls[0]
    assert upstream.url.path == "/range/5BAA6"
    assert upstream.headers["Add-Padding"] == "true"


@pytest.mark.parametrize("prefix", ["5BAA", "5BAA61", "ZZZZZ", "5BA-6"])
def test_range_rejects_anything_but_five_hex_characters(hibp, prefix):
    response = TestClient(_app()).get(f"/backend/password/range/{prefix}")

    assert response.status_code == 422
    assert response.json()["error_code"] == "validation_error"
    assert hibp.calls == []


def test_range_maps_upstream_failure_to_hibp_unavailable(hibp):
    hibp.status = 503

    response = TestClient(_app()).get("/backend/password/range/5BAA6")

    assert response.status_code == 502
    assert response.json()["error_code"] == "hibp_unavailable"


def test_plaintext_check_endpoint_has_been_removed(hibp):
    app = _app()

    # "password123" is a recognised placeholder for the repository secret scan.
    response = TestClient(app).post("/backend/password/check", json={"password": "password123"})

    assert response.status_code == 404
    assert response.json()["error_code"] == "not_found"
    assert hibp.calls == []
    assert "/backend/password/check" not in app.openapi()["paths"]


def test_parse_range_body_normalizes_and_skips_malformed_lines():
    body = f"SHORT:1\nno separator\n{PASSWORD_SUFFIX.lower()}: 7 \n{PADDING_SUFFIX}:x\n"

    assert parse_range_body(body) == {PASSWORD_SUFFIX: 7}
