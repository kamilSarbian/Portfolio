from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt
from fastapi import Depends, status
from fastapi.security import OAuth2PasswordBearer
from models.user import User
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .errors import ApiError, ErrorCode

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/backend/auth/login")

# Same cost and "2b" format passlib produced, so new and existing hashes match.
BCRYPT_ROUNDS = 12
BCRYPT_MAX_PASSWORD_BYTES = 72
# The Rust bcrypt backend panics (BaseException) on some malformed hashes instead of
# raising ValueError, so the format is checked before calling it.
_BCRYPT_HASH_PATTERN = re.compile(r"\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}")


REQUIRED_TOKEN_CLAIMS = ["exp", "iat", "sub"]


def _jwt_key() -> str:
    return settings.jwt_secret.get_secret_value()


def password_fits_bcrypt(password: str) -> bool:
    """Return whether bcrypt can use the whole password (at most 72 UTF-8 bytes)."""

    return len(password.encode("utf-8")) <= BCRYPT_MAX_PASSWORD_BYTES


def hash_password(password: str) -> str:
    """Hash a plaintext password with bcrypt.

    Raises:
        ValueError: If the password is longer than bcrypt's 72-byte input limit.
    """

    if not password_fits_bcrypt(password):
        raise ValueError("Password exceeds bcrypt's 72-byte input limit.")
    salt = bcrypt.gensalt(rounds=BCRYPT_ROUNDS)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("ascii")


def verify_password(password: str, hashed: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash.

    The previous passlib implementation silently used only the first 72 bytes of
    a password, so the input is truncated the same way to keep those accounts
    working. Malformed hashes never verify.
    """

    if not _BCRYPT_HASH_PATTERN.fullmatch(hashed or ""):
        return False

    candidate = password.encode("utf-8")[:BCRYPT_MAX_PASSWORD_BYTES]
    try:
        return bcrypt.checkpw(candidate, hashed.encode("ascii"))
    except ValueError:
        return False


def create_access_token(*, sub: str, role: str, expires_minutes: int | None = None) -> str:
    """Create a signed JWT access token for a user and role."""

    now = datetime.now(UTC)
    exp_min = expires_minutes if expires_minutes is not None else settings.access_token_expire_min
    payload = {
        "sub": sub,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=exp_min)).timestamp()),
    }
    return jwt.encode(payload, _jwt_key(), algorithm=settings.jwt_alg)


def decode_token(token: str) -> dict[str, object]:
    """Decode and validate a signed JWT access token.

    Tokens without an expiry, issue time, or subject are rejected, so a validly
    signed token can never be valid forever.
    """

    return jwt.decode(
        token,
        _jwt_key(),
        algorithms=[settings.jwt_alg],
        options={"require": REQUIRED_TOKEN_CLAIMS},
    )


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the active database user represented by a bearer token."""

    cred_exc = ApiError(
        status_code=status.HTTP_401_UNAUTHORIZED,
        error_code=ErrorCode.AUTHENTICATION_REQUIRED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = decode_token(token)
        sub: str | None = payload.get("sub")
        if not sub:
            raise cred_exc
    except jwt.InvalidTokenError as exc:
        raise cred_exc from exc

    user = db.scalar(select(User).where(User.email == sub))
    if not user or not user.is_active:
        raise cred_exc

    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Require the current authenticated user to have the admin role."""

    if current_user.role != "admin":
        raise ApiError(
            status_code=status.HTTP_403_FORBIDDEN,
            error_code=ErrorCode.ADMIN_REQUIRED,
            detail="Admin only",
        )
    return current_user
