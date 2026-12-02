"""Authentication and authorization tests against PostgreSQL migrated by Alembic."""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from core.config import settings
from core.db import get_db
from core.errors import register_error_handlers
from core.rate_limit import auth_rate_limit
from core.security import create_access_token, hash_password, verify_password
from fastapi import FastAPI
from fastapi.testclient import TestClient
from models.user import User
from pydantic import SecretStr
from routers.auth import router as auth_router
from routers.users import router as users_router
from services import user_service
from sqlalchemy import func, select
from sqlalchemy.orm import Session

pytestmark = pytest.mark.postgres

JWT_TEST_SECRET = "postgres-auth-tests-secret-0123456789abcdef"
DEMO_PASSWORD = "Password123"  # recognised placeholder for the repository secret scan
USER_EMAIL = "user@example.com"
ADMIN_EMAIL = "admin@example.com"


@pytest.fixture
def client(db_session: Session, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setattr(settings, "jwt_secret", SecretStr(JWT_TEST_SECRET))

    app = FastAPI()
    register_error_handlers(app)
    app.include_router(auth_router)
    app.include_router(users_router)

    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[auth_rate_limit] = lambda: None
    return TestClient(app)


def _register(client: TestClient, email: str = USER_EMAIL, password: str = DEMO_PASSWORD):
    return client.post("/backend/auth/register", json={"email": email, "password": password})


def _login(client: TestClient, email: str = USER_EMAIL, password: str = DEMO_PASSWORD):
    return client.post("/backend/auth/login", data={"username": email, "password": password})


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _registered_token(client: TestClient, email: str = USER_EMAIL) -> str:
    assert _register(client, email).status_code == 201
    response = _login(client, email)
    assert response.status_code == 200
    return response.json()["access_token"]


def _add_admin(db_session: Session) -> None:
    db_session.add(
        User(
            email=ADMIN_EMAIL,
            hashed_password=hash_password(DEMO_PASSWORD),
            role="admin",
            is_active=True,
        )
    )
    db_session.commit()


def _future() -> int:
    return int((datetime.now(UTC) + timedelta(minutes=5)).timestamp())


def test_register_stores_only_a_bcrypt_hash_and_returns_a_public_profile(client, db_session):
    response = _register(client)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"id", "email", "role", "is_active", "created_at"}
    assert body["email"] == USER_EMAIL
    assert body["role"] == "user"
    assert body["is_active"] is True

    stored = db_session.scalar(select(User).where(User.email == USER_EMAIL))
    assert stored.hashed_password != DEMO_PASSWORD
    assert stored.hashed_password.startswith("$2b$")
    assert verify_password(DEMO_PASSWORD, stored.hashed_password)


def test_register_rejects_a_duplicate_email(client):
    assert _register(client).status_code == 201

    response = _register(client)

    assert response.status_code == 409
    assert response.json()["error_code"] == "user_already_exists"


def test_register_cannot_assign_the_admin_role(client):
    response = client.post(
        "/backend/auth/register",
        json={"email": USER_EMAIL, "password": DEMO_PASSWORD, "role": "admin"},
    )

    assert response.status_code == 201
    assert response.json()["role"] == "user"


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "not-an-email", "password": DEMO_PASSWORD},
        {"email": USER_EMAIL, "password": "test1"},  # shorter than the 8-character minimum
        {"email": USER_EMAIL},
    ],
)
def test_register_validates_input_without_echoing_it(client, payload):
    response = client.post("/backend/auth/register", json=payload)

    assert response.status_code == 422
    assert response.json()["error_code"] == "validation_error"
    assert "not-an-email" not in response.text


def test_login_returns_a_bearer_token_with_expected_claims(client):
    _register(client)

    response = _login(client)

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    claims = jwt.decode(body["access_token"], JWT_TEST_SECRET, algorithms=["HS256"])
    assert claims["sub"] == USER_EMAIL
    assert claims["role"] == "user"
    assert claims["exp"] > claims["iat"]


def test_login_failures_do_not_reveal_whether_the_email_exists(client):
    _register(client)

    wrong_password = _login(client, password="Wrong-Password123")
    unknown_email = _login(client, email="nobody@example.com")

    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == unknown_email.json()
    assert wrong_password.json()["error_code"] == "invalid_credentials"


def test_profile_returns_the_authenticated_user(client):
    token = _registered_token(client)

    response = client.get("/backend/users/profile", headers=_bearer(token))

    assert response.status_code == 200
    assert response.json()["user"]["email"] == USER_EMAIL


def _expired_token() -> str:
    return create_access_token(sub=USER_EMAIL, role="user", expires_minutes=-1)


def _token_signed_with_another_secret() -> str:
    return jwt.encode(
        {"sub": USER_EMAIL, "role": "user", "exp": _future()},
        "a-different-secret-0123456789abcdefgh",
        algorithm="HS256",
    )


def _token_without_subject() -> str:
    return jwt.encode({"role": "user", "exp": _future()}, JWT_TEST_SECRET, algorithm="HS256")


def _token_for_unknown_user() -> str:
    return create_access_token(sub="ghost@example.com", role="user")


def _token_without_expiry() -> str:
    issued_at = int(datetime.now(UTC).timestamp())
    return jwt.encode(
        {"sub": USER_EMAIL, "role": "user", "iat": issued_at}, JWT_TEST_SECRET, algorithm="HS256"
    )


def _token_without_issued_at() -> str:
    return jwt.encode(
        {"sub": USER_EMAIL, "role": "user", "exp": _future()}, JWT_TEST_SECRET, algorithm="HS256"
    )


def _unsigned_token() -> str:
    return jwt.encode({"sub": USER_EMAIL, "role": "user", "exp": _future()}, None, algorithm="none")


@pytest.mark.parametrize(
    "make_headers",
    [
        lambda: {},
        lambda: _bearer("not-a-jwt"),
        lambda: _bearer(_expired_token()),
        lambda: _bearer(_token_signed_with_another_secret()),
        lambda: _bearer(_token_without_subject()),
        lambda: _bearer(_token_for_unknown_user()),
        lambda: _bearer(_token_without_expiry()),
        lambda: _bearer(_token_without_issued_at()),
        lambda: _bearer(_unsigned_token()),
    ],
    ids=[
        "missing",
        "malformed",
        "expired",
        "wrong-secret",
        "no-subject",
        "unknown-user",
        "no-expiry",
        "no-issued-at",
        "alg-none",
    ],
)
def test_profile_rejects_missing_and_invalid_tokens(
    client, make_headers: Callable[[], dict[str, str]]
):
    _register(client)

    response = client.get("/backend/users/profile", headers=make_headers())

    assert response.status_code == 401
    assert response.json()["error_code"] == "authentication_required"
    assert response.headers["www-authenticate"] == "Bearer"


def test_deactivated_user_can_neither_log_in_nor_reuse_a_token(client, db_session):
    token = _registered_token(client)
    user = db_session.scalar(select(User).where(User.email == USER_EMAIL))
    user.is_active = False
    db_session.commit()

    assert _login(client).status_code == 401
    assert client.get("/backend/users/profile", headers=_bearer(token)).status_code == 401


def test_user_list_requires_the_admin_role(client):
    token = _registered_token(client)

    response = client.get("/backend/users", headers=_bearer(token))

    assert response.status_code == 403
    assert response.json()["error_code"] == "admin_required"


def test_admin_role_comes_from_the_database_not_the_token(client):
    _register(client)
    forged = create_access_token(sub=USER_EMAIL, role="admin")

    response = client.get("/backend/users", headers=_bearer(forged))

    assert response.status_code == 403


def test_admin_can_list_users(client, db_session):
    _register(client)
    _add_admin(db_session)
    admin_token = _login(client, email=ADMIN_EMAIL).json()["access_token"]

    response = client.get("/backend/users", headers=_bearer(admin_token))

    assert response.status_code == 200
    emails = [user["email"] for user in response.json()["users"]]
    assert emails == [USER_EMAIL, ADMIN_EMAIL]


def test_concurrent_duplicate_registration_returns_409_not_500(client, monkeypatch):
    assert _register(client).status_code == 201
    # Simulate a second request that passed the existence check before the first
    # insert was committed, so only the database unique index can stop it.
    monkeypatch.setattr(user_service, "get_user_by_email", lambda _db, _email: None)

    response = _register(client)

    assert response.status_code == 409
    assert response.json()["error_code"] == "user_already_exists"


def test_register_stores_the_email_in_lower_case(client, db_session):
    response = _register(client, email="Mixed.Case@Example.COM")

    assert response.status_code == 201
    assert response.json()["email"] == "mixed.case@example.com"
    stored = db_session.scalar(select(User.email))
    assert stored == "mixed.case@example.com"


def test_login_and_duplicates_ignore_email_case_and_spaces(client):
    assert _register(client, email="Mixed.Case@Example.COM").status_code == 201

    assert _login(client, email="  MIXED.case@example.com ").status_code == 200
    duplicate = _register(client, email="mixed.CASE@example.com")
    assert duplicate.status_code == 409
    assert duplicate.json()["error_code"] == "user_already_exists"


def test_accounts_stored_before_normalization_still_work(client, db_session):
    db_session.add(
        User(
            email="Legacy.User@Example.com",
            hashed_password=hash_password(DEMO_PASSWORD),
            role="user",
            is_active=True,
        )
    )
    db_session.commit()

    login = _login(client, email="legacy.user@example.com")
    assert login.status_code == 200
    profile = client.get("/backend/users/profile", headers=_bearer(login.json()["access_token"]))

    assert profile.status_code == 200
    # The response schema (EmailStr) lower-cases the domain; the account itself is unchanged.
    assert profile.json()["user"]["email"].lower() == "legacy.user@example.com"
    assert _register(client, email="legacy.user@example.com").status_code == 409


def test_account_with_a_passlib_hash_can_still_log_in(client, db_session):
    # bcrypt hash created by the previous passlib implementation for "Password123".
    legacy_hash = "".join(("$2b$12$rLEwUSDFEAMXzLi03OMdqe", "vILqS2DuVuT/uozGIimHfkre1yfutIO"))
    db_session.add(User(email=USER_EMAIL, hashed_password=legacy_hash, role="user", is_active=True))
    db_session.commit()

    assert _login(client).status_code == 200


def test_register_rejects_passwords_bcrypt_would_truncate(client):
    response = _register(client, password="test" + "x" * 69)  # 73 bytes

    assert response.status_code == 422
    assert response.json()["fields"] == [{"field": "body.password", "type": "value_error"}]


def test_previous_tests_left_no_rows_behind(db_session):
    # Runs last in this module: every earlier test registered users, and all of
    # them must have been rolled back with the test transaction.
    assert db_session.scalar(select(func.count()).select_from(User)) == 0
