from __future__ import annotations

from pydantic import BaseModel, EmailStr, Field


class ContactIn(BaseModel):
    name: str = Field(
        min_length=2,
        max_length=80,
        pattern=r"^[^\r\n]+$",
        description="Sender name. Line breaks are rejected because the name is used in email headers.",
    )
    email: EmailStr = Field(description="Sender email address.")
    message: str = Field(min_length=20, max_length=4000, description="Contact message body.")
    company: str | None = Field(default=None, max_length=120, description="Optional company name.")
    website: str | None = Field(
        default=None, max_length=200, description="Optional website or honeypot field."
    )
    lang: str | None = Field(
        default=None, max_length=8, description="Preferred language: pl, en, or no."
    )
    ask_ai_direction: bool = Field(
        default=False,
        description=(
            "Whether JARVIS should prepare an AI-assisted technical direction. "
            "The direction is emailed only to the site owner, never to the sender."
        ),
    )
