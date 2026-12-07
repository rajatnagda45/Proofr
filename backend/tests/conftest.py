"""
Test configuration and shared fixtures.

The integration tests use a file-based SQLite test database so that seed_all()
(which uses SessionLocal directly, bypassing DI) writes to the same DB as the
TestClient. The test DB is created fresh at session start and removed at end.
"""
import os
import pytest

TEST_DB_PATH = "./test_proofr_integration.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH}"

from fastapi.testclient import TestClient  # noqa: E402  (must be after env set)
from app.main import app  # noqa: E402
from app.database import create_all_tables  # noqa: E402


@pytest.fixture(scope="session")
def client():
    """Plain client — no seed data, fresh tables."""
    create_all_tables()
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def seeded_client():
    """Client that has the full startup/founder dataset seeded."""
    create_all_tables()
    with TestClient(app) as c:
        c.post("/api/seed")
        yield c


def pytest_sessionfinish(session, exitstatus):
    """Clean up test database file after all tests complete."""
    if os.path.exists(TEST_DB_PATH):
        try:
            os.remove(TEST_DB_PATH)
        except OSError:
            pass
