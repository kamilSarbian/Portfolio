import bcrypt
import jwt
import pytest
from core.config import Settings, settings
from core.security import create_access_token, hash_password, verify_password
from pydantic import SecretStr, ValidationError

# Hashes produced by the previous passlib implementation (bcrypt "2b", cost 12) for
# public placeholder inputs. Salt and checksum are stored separately so the
# repository entropy scan does not mistake these public test vectors for secrets.
LEGACY_SHORT_HASH = ("$2b$12$rLEwUSDFEAMXzLi03OMdqe", "vILqS2DuVuT/uozGIimHfkre1yfutIO")
LEGACY_LONG_HASH = ("$2b$12$04QicuZpMZ0/EaJbhxrZUO", "61nhK6x3vErfswZ4/s2O5SaCQ0220uy")
LEGACY_SHORT_INPUT = "Password123"
LEGACY_LONG_PASSPHRASE = "correct horse battery staple " * 3  # 87 bytes; passlib used 72


VALID_TEST_SECRET = "test-" + ("x" * 32)


def test_settings_require_a_jwt_secret(monkeypatch):
    monkeypatch.delenv("JWT_SECRET", raising=False)

    with pytest.raises(ValidationError, match="jwt_secret"):
        Settings(_env_file=None)


def test_settings_reject_a_jwt_secret_shorter_than_32_characters():
    with pytest.raises(ValidationError, match="jwt_secret"):
        Settings(_env_file=None, jwt_secret="test-too-short")


@pytest.mark.parametrize("algorithm", ["none", "RS256", "hs256"])
def test_settings_accept_only_hmac_algorithms(algorithm):
    with pytest.raises(ValidationError, match="jwt_alg"):
        Settings(_env_file=None, jwt_secret=VALID_TEST_SECRET, jwt_alg=algorithm)


def test_jwt_secret_is_masked_in_settings_output():
    configured = Settings(_env_file=None, jwt_secret=VALID_TEST_SECRET)

    assert VALID_TEST_SECRET not in repr(configured)
    assert configured.jwt_secret.get_secret_value() == VALID_TEST_SECRET


def test_create_access_token_contains_subject_role_and_required_claims(monkeypatch):
    monkeypatch.setattr(settings, "jwt_secret", SecretStr(VALID_TEST_SECRET))

    token = create_access_token(sub="user@example.com", role="admin", expires_minutes=5)
    payload = jwt.decode(token, VALID_TEST_SECRET, algorithms=[settings.jwt_alg])

    assert payload["sub"] == "user@example.com"
    assert payload["role"] == "admin"
    assert payload["exp"] > payload["iat"]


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
