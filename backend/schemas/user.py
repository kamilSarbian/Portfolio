from __future__ import annotations

from datetime import datetime

from core.security import BCRYPT_MAX_PASSWORD_BYTES, password_fits_bcrypt
from pydantic import BaseModel, EmailStr, Field, field_serializer, field_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def password_within_bcrypt_limit(cls, value: str) -> str:
        """Reject passwords bcrypt would silently truncate."""

        if not password_fits_bcrypt(value):
            raise ValueError(
                f"Password must be at most {BCRYPT_MAX_PASSWORD_BYTES} bytes when UTF-8 encoded."
            )
        return value


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}

    @field_serializer("created_at")
    def serialize_created_at(self, value: datetime, _info: object) -> str:
        """Serialize timestamps consistently for the public API."""

        return value.strftime("%Y-%m-%d %H:%M:%S")


class ProfileResponse(BaseModel):
    user: UserOut


class UsersResponse(BaseModel):
    users: list[UserOut]
