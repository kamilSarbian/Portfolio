from __future__ import annotations

from pydantic import BaseModel, Field


class PasswordRangeResponse(BaseModel):
    prefix: str = Field(description="Uppercase 5-character SHA-1 prefix that was queried.")
    suffixes: dict[str, int] = Field(
        description=(
            "Map of 35-character SHA-1 suffixes to breach counts. Zero-count padding "
            "entries are included so the response size does not reveal the result."
        )
    )
