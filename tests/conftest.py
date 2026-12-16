import os

os.environ.update(APP_ENV="development", DATABASE_URL="sqlite://", SECRET_KEY="test-secret-key-0123456789-abcdefghij",
                  AZURE_AI_ENDPOINT="", AZURE_AI_KEY="", AZURE_AI_MODEL="")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from sqlalchemy import create_engine, event

from app.core.config import Settings
from app.core.rate_limit import limiter
from app.database.session import Base, get_db
from app.main import app
from app.models import models  # noqa: F401
from app.services import azure_ai_service
from app.services.azure_ai_service import AzureAIService, get_ai_service
from fakes import FakeClient


@pytest.fixture
def fake():
    return FakeClient()


@pytest.fixture
def make_client(fake):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    event.listen(engine, "connect", lambda conn, _: conn.execute("PRAGMA foreign_keys=ON"))
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)

    def db():
        with factory() as session:
            yield session

    service = AzureAIService(Settings(_env_file=None, azure_ai_endpoint="https://x.openai.azure.com",
                                      azure_ai_key="test-key", azure_ai_model="test-model"), client=fake)
    app.dependency_overrides = {get_db: db, get_ai_service: lambda: service}
    azure_ai_service._service = service  # used where the service is fetched directly
    limiter.reset()
    yield lambda: TestClient(app)
    app.dependency_overrides = {}
    azure_ai_service._service = None
    engine.dispose()


def register(client, name="asha"):
    r = client.post("/api/auth/register", json={"username": name, "email": f"{name}@example.com",
                                                "password": "Passw0rd!x"})
    assert r.status_code == 201, r.text
    return r.json()["user"]


@pytest.fixture
def client(make_client):
    c = make_client()
    register(c)
    return c
