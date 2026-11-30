import os

# Set these BEFORE the app is imported, so tests can never touch your real database.
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "test-secret-key-for-tests-only-0123456789"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401  (registers the tables)
from app.api.deps import get_extractor
from app.core.config import settings
from app.db import Base, get_db
from app.main import app as fastapi_app
from app.schemas.size_chart import SizeChart

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"0" * 64

FAKE_CHART = SizeChart(
    garment_type="shirt",
    unit="cm",
    measurement_basis="body",
    sizes=[
        {"label": "S", "measurements": {"chest": 92, "waist": 78}},
        {"label": "M", "measurements": {"chest": 98, "waist": 84}},
        {"label": "L", "measurements": {"chest": 104, "waist": 90}},
    ],
)


def fake_extractor(_path):
    return FAKE_CHART


@pytest.fixture()
def client(tmp_path, monkeypatch):
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_db():
        with TestSession() as db:
            yield db

    fastapi_app.dependency_overrides[get_db] = override_db
    fastapi_app.dependency_overrides[get_extractor] = lambda: fake_extractor
    monkeypatch.setattr(settings, "upload_dir", tmp_path / "uploads")

    with TestClient(fastapi_app) as test_client:
        yield test_client

    fastapi_app.dependency_overrides.clear()
    engine.dispose()


@pytest.fixture()
def make_headers(client):
    """Register a user, log in, and return the Authorization header."""

    def _make(email="ana@example.com", password="correct-horse-battery"):
        client.post("/auth/register", json={"email": email, "password": password})
        response = client.post("/auth/login", data={"username": email, "password": password})
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    return _make
