import pytest
from services.language import normalize_language, resolve_language


def test_resolve_language_uses_the_explicit_preference_first():
    assert resolve_language("en", "pl-PL,pl;q=0.9") == "en"


def test_resolve_language_supports_a_norwegian_bokmal_header():
    assert resolve_language(None, "nb-NO,nb;q=0.9") == "no"


def test_resolve_language_defaults_to_english():
    assert resolve_language(None, None) == "en"


def test_resolve_language_falls_back_to_the_header_for_unsupported_preferences():
    assert resolve_language("de", "pl-PL,pl;q=0.9") == "pl"


@pytest.mark.parametrize(
    ("code", "expected"),
    [
        ("pl", "pl"),
        ("PL", "pl"),
        ("nb", "no"),
        ("nb-NO", "no"),
        ("no_NO", "no"),
        ("pl;q=0.8", "pl"),
        (" en-GB ", "en"),
        ("de", None),
        ("", None),
        (None, None),
    ],
)
def test_normalize_language(code, expected):
    assert normalize_language(code) == expected
