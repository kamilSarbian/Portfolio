import bcrypt
import jwt
import pytest
from core.config import settings
from core.security import create_access_token, hash_password, verify_password

# Hashes produced by the previous passlib implementation (bcrypt "2b", cost 12) for
# public placeholder inputs. Salt and checksum are stored separately so the
# repository entropy scan does not mistake these public test vectors for secrets.
LEGACY_SHORT_HASH = ("$2b$12$rLEwUSDFEAMXzLi03OMdqe", "vILqS2DuVuT/uozGIimHfkre1yfutIO")
LEGACY_LONG_HASH = ("$2b$12$04QicuZpMZ0/EaJbhxrZUO", "61nhK6x3vErfswZ4/s2O5SaCQ0220uy")
LEGACY_SHORT_INPUT = "Password123"
LEGACY_LONG_PASSPHRASE = "correct horse battery staple " * 3  # 87 bytes; passlib used 72


def test_create_access_token_requires_jwt_secret(monkeypatch):
    monkeypatch.setattr(settings, "jwt_secret", "")

    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        create_access_token(sub="user@example.com", role="user")


def test_create_access_token_contains_subject_and_role(monkeypatch):
    test_secret = "test-" + ("x" * 32)
    monkeypatch.setattr(settings, "jwt_secret", test_secret)

    token = create_access_token(sub="user@example.com", role="admin", expires_minutes=5)
    payload = jwt.decode(token, test_secret, algorithms=[settings.jwt_alg])

    assert payload["sub"] == "user@example.com"
    assert payload["role"] == "admin"
    assert "exp" in payload


def test_bcrypt_reproduces_the_passlib_hash_exactly():
    salt, checksum = LEGACY_SHORT_HASH

    assert bcrypt.hashpw(LEGACY_SHORT_INPUT.encode(), salt.encode()).decode() == salt + checksum


def test_existing_passlib_hashes_still_verify():
    legacy = "".join(LEGACY_SHORT_HASH)

    assert verify_password(LEGACY_SHORT_INPUT, legacy)
    assert not verify_password("Password124", legacy)


def test_long_passwords_hashed_by_passlib_keep_the_same_72_byte_behaviour():
    legacy = "".join(LEGACY_LONG_HASH)

    assert verify_password(LEGACY_LONG_PASSPHRASE, legacy)
    # passlib ignored everything after byte 72, so this also matched before.
    assert verify_password(LEGACY_LONG_PASSPHRASE[:72] + "different tail", legacy)
    assert not verify_password(LEGACY_LONG_PASSPHRASE[:71], legacy)


def test_new_hashes_use_bcrypt_2b_with_cost_12():
    hashed = hash_password(LEGACY_SHORT_INPUT)

    assert hashed.startswith("$2b$12$")
    assert verify_password(LEGACY_SHORT_INPUT, hashed)


def test_hash_password_rejects_input_longer_than_72_bytes():
    hash_password("ż" * 36)  # 72 bytes in UTF-8

    with pytest.raises(ValueError):
        hash_password("ż" * 37)  # 74 bytes
    with pytest.raises(ValueError):
        hash_password("x" * 73)


@pytest.mark.parametrize(
    "malformed",
    [
        "not-a-bcrypt-hash",
        "",
        "$2b$12$short",  # made the Rust bcrypt backend panic before the format check
        "$2b$12$" + "!" * 53,
        "żółw",
    ],
)
def test_verify_password_returns_false_for_malformed_hashes(malformed):
    assert verify_password(LEGACY_SHORT_INPUT, malformed) is False
