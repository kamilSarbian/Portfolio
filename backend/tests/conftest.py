"""Fixtures for tests that need a real PostgreSQL database.

Tests marked ``postgres`` run against ``TEST_DATABASE_URL``, which must point to a
database already migrated with ``alembic upgrade head``. Each test runs inside a
transaction that is rolled back afterwards, so tests never see each other's data.

Without ``TEST_DATABASE_URL`` these tests are skipped locally. CI sets
``REQUIRE_POSTGRES_TESTS=1`` so a missing database fails the run instead.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL", "")
REQUIRE_POSTGRES_TESTS = os.getenv("REQUIRE_POSTGRES_TESTS") == "1"
BACKEND_DIR = Path(__file__).resolve().parents[1]


def pytest_collection_modifyitems(config: pytest.Config, items: list[pytest.Item]) -> None:
    if TEST_DATABASE_URL:
        return

    postgres_items = [item for item in items if "postgres" in item.keywords]
    if postgres_items and REQUIRE_POSTGRES_TESTS:
        raise pytest.UsageError("REQUIRE_POSTGRES_TESTS=1 but TEST_DATABASE_URL is not set.")

    skip = pytest.mark.skip(reason="TEST_DATABASE_URL is not set")
    for item in postgres_items:
        item.add_marker(skip)


def _alembic_head() -> str | None:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    return ScriptDirectory.from_config(config).get_current_head()


@pytest.fixture(scope="session")
def pg_engine() -> Iterator[Engine]:
    """Engine for the test database, verified to be migrated to the Alembic head."""

    engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    try:
        with engine.connect() as connection:
            current = connection.execute(
                text("SELECT version_num FROM alembic_version")
            ).scalar_one_or_none()
    except SQLAlchemyError as exc:
        engine.dispose()
        pytest.fail(
            f"Test database is not migrated ({type(exc).__name__}). Run 'alembic upgrade head'."
        )

    head = _alembic_head()
    if current != head:
        engine.dispose()
        pytest.fail(
            f"Test database is at {current!r}, expected {head!r}. Run 'alembic upgrade head'."
        )

    yield engine
    engine.dispose()


@pytest.fixture
def db_session(pg_engine: Engine) -> Iterator[Session]:
    """Session whose commits become savepoints inside a transaction rolled back after the test."""

    connection = pg_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()
