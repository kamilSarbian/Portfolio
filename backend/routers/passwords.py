from __future__ import annotations

import httpx
from core.config import settings
from core.errors import ApiError, ErrorCode
from core.rate_limit import password_rate_limit
from fastapi import APIRouter, Depends, Path
from pydantic import BaseModel, Field
from schemas.common import ErrorResponse
from services.hibp_service import fetch_range

router = APIRouter(
    prefix="/backend/password",
    tags=["passwords"],
    dependencies=[Depends(password_rate_limit)],
)


class PasswordRangeResponse(BaseModel):
    prefix: str = Field(description="Uppercase 5-character SHA-1 prefix that was queried.")
    suffixes: dict[str, int] = Field(
        description=(
            "Map of 35-character SHA-1 suffixes to breach counts. Zero-count padding "
            "entries are included so the response size does not reveal the result."
        )
    )


@router.get(
    "/range/{prefix}",
    response_model=PasswordRangeResponse,
    summary="Get breach counts for a SHA-1 prefix (k-anonymity)",
    description=(
        "Returns Have I Been Pwned breach counts for every SHA-1 suffix that shares the "
        "given 5-character prefix. The client hashes the password locally and compares "
        "its own suffix, so neither the password nor its full hash is sent to this API."
    ),
    responses={
        422: {"model": ErrorResponse, "description": "Prefix is not 5 hexadecimal characters."},
        429: {"model": ErrorResponse, "description": "Password check rate limit exceeded."},
        502: {"model": ErrorResponse, "description": "Upstream HIBP request failed."},
    },
)
async def password_range(
    prefix: str = Path(
        pattern=r"^[0-9A-Fa-f]{5}$",
        description="First 5 hexadecimal characters of the password's SHA-1 hash.",
    ),
) -> dict[str, object]:
    """Return HIBP breach counts for all SHA-1 suffixes sharing ``prefix``."""

    normalized = prefix.upper()
    try:
        async with httpx.AsyncClient(timeout=settings.http_timeout_s) as client:
            suffixes = await fetch_range(client, settings.hibp_base, normalized)
    except httpx.HTTPError as exc:
        raise ApiError(
            status_code=502,
            error_code=ErrorCode.HIBP_UNAVAILABLE,
            detail="HIBP request failed.",
        ) from exc

    return {"prefix": normalized, "suffixes": suffixes}
