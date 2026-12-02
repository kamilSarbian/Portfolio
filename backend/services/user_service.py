from __future__ import annotations

from core.security import hash_password, verify_password
from models.user import User
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session


class UserAlreadyExistsError(Exception):
    """Raised when an account with the same email address already exists."""


class InvalidCredentialsError(Exception):
    """Raised when the email, password, or account state does not allow login."""


def normalize_email(email: str) -> str:
    """Return the canonical form used to store and look up email addresses."""

    return email.strip().lower()


def get_user_by_email(db: Session, email: str) -> User | None:
    """Return a user by email address, ignoring case and surrounding spaces.

    Comparing lower-cased values also finds accounts stored before addresses
    were normalized, so no data migration is needed.
    """

    return db.scalar(select(User).where(func.lower(User.email) == normalize_email(email)))


def create_user(db: Session, *, email: str, password: str, role: str = "user") -> User:
    """Create and persist a user with a securely hashed password.

    Raises:
        UserAlreadyExistsError: If the email address is already registered.
    """

    if get_user_by_email(db, email):
        raise UserAlreadyExistsError(email)

    user = User(
        email=normalize_email(email),
        hashed_password=hash_password(password),
        role=role,
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        # Another request registered the same email between the check above and
        # this insert; the unique index is the final guard.
        db.rollback()
        raise UserAlreadyExistsError(email) from exc
    db.refresh(user)
    return user


def authenticate_user(db: Session, *, email: str, password: str) -> User:
    """Validate credentials and return the active user.

    Raises:
        InvalidCredentialsError: If the account is unknown, inactive, or the
            password does not match. The cases are deliberately not distinguished.
    """

    user = get_user_by_email(db, email)
    if not user or not user.is_active or not verify_password(password, user.hashed_password):
        raise InvalidCredentialsError

    return user


def list_users(db: Session) -> list[User]:
    """Return all users ordered by their database identifier."""

    return list(db.scalars(select(User).order_by(User.id)))
