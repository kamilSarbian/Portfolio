from __future__ import annotations

SUPPORTED_LANGUAGES = ("en", "pl", "no")
DEFAULT_LANGUAGE = "en"


def normalize_language(code: str | None) -> str | None:
    """Map a language code or tag such as "pl", "nb-NO", or "no;q=0.8" to a supported language.

    Norwegian Bokmål ("nb") maps to "no". Returns None for unsupported or empty input.
    """

    if not code:
        return None
    base = code.split(";")[0].strip().lower().replace("_", "-").split("-")[0]
    if base == "nb":
        base = "no"
    return base if base in SUPPORTED_LANGUAGES else None


def resolve_language(preferred: str | None, accept_language: str | None = None) -> str:
    """Choose the explicit preference, then the first Accept-Language entry, then English."""

    first_accepted = (accept_language or "").split(",")[0]
    return normalize_language(preferred) or normalize_language(first_accepted) or DEFAULT_LANGUAGE
