from __future__ import annotations

from pathlib import Path
from typing import Literal

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

API_DIR = Path(__file__).resolve().parents[1]
ENV_PATH = API_DIR / ".env"


class Settings(BaseSettings):
    app_name: str = "portfolio-api"

    # HIBP / HTTP
    hibp_base: str = "https://api.pwnedpasswords.com"
    http_timeout_s: float = 10.0

    # Upload
    max_upload_mb: int = 10
    allowed_mime: set[str] = {"image/jpeg", "image/png", "image/webp"}
    max_image_pixels: int = 50_000_000

    # Bounded CPU-heavy work. Requests wait up to the timeout for a free slot,
    # then receive 503 server_busy instead of piling up in memory.
    ml_max_concurrency: int = 1
    ml_queue_timeout_s: float = 20.0
    image_max_concurrency: int = 2
    image_queue_timeout_s: float = 10.0

    # Email
    email_enabled: bool = True
    smtp_host: str = Field(default="", validation_alias=AliasChoices("EMAIL_HOST", "SMTP_HOST"))
    smtp_port: int = Field(default=587, validation_alias=AliasChoices("EMAIL_PORT", "SMTP_PORT"))
    smtp_user: str = Field(default="", validation_alias=AliasChoices("EMAIL_USERNAME", "SMTP_USER"))
    smtp_password: str = Field(
        default="", validation_alias=AliasChoices("EMAIL_PASSWORD", "SMTP_PASSWORD")
    )
    smtp_from: str = Field(default="", validation_alias=AliasChoices("EMAIL_FROM", "SMTP_FROM"))
    owner_email: str = Field(
        default="", validation_alias=AliasChoices("CONTACT_RECEIVER_EMAIL", "OWNER_EMAIL")
    )

    # AI-assisted inquiry workflow
    jarvis_enabled: bool = False
    jarvis_url: str = ""
    jarvis_timeout_seconds: float = 10.0
    jarvis_api_key: str = ""

    # ML
    clip_model: str = "ViT-B-32"
    clip_pretrained: str = "laion2b_s34b_b79k"
    clip_device: str = "cpu"

    database_url: str = "postgresql+psycopg2://postgres:postgres@127.0.0.1:5432/portfolio"
    # Required: the app refuses to start without a signing key of at least 32
    # characters instead of failing on the first login.
    jwt_secret: SecretStr = Field(min_length=32)
    # HMAC only; the server, never the token header, decides the algorithm.
    jwt_alg: Literal["HS256", "HS384", "HS512"] = "HS256"
    access_token_expire_min: int = 60

    # Lightweight in-memory rate limiting for demo/public endpoints.
    rate_limit_window_s: int = 60
    rate_limit_auth: int = 10
    rate_limit_contact: int = 5
    rate_limit_password: int = 20
    rate_limit_upload: int = 20

    model_config = SettingsConfigDict(
        env_file=str(ENV_PATH),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


settings = Settings()
