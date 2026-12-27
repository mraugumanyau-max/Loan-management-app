import pytest
from fastapi.testclient import TestClient

from app import models  # noqa: F401  (loads every table so create_all knows about them)
from app.database import Base, get_db
from app.main import app
from tests.database import TestingSessionLocal, engine


@pytest.fixture
def client():
    """A test client talking to the app, using a fresh empty database for EACH test."""
    Base.metadata.create_all(bind=engine)

    # Swap the real database for the test one
    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as test_client:
        yield test_client  # ← the test runs here

    # Clean up: put the real database back, and throw the test tables away
    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)