from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.db import models  # noqa: F401
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.modules.auth.security import hash_password
from app.modules.contracts.storage import LocalStorage, get_storage
from app.modules.users.models import User

ADMIN_PASSWORD = "RootAccess!2026"
EMPLOYEE_PASSWORD = "StaffAccess!2026"
OTHER_PASSWORD = "OtherAccess!2026"
TEST_SECRET_KEY = "test-only-secret-key-at-least-32-bytes"


@pytest.fixture(autouse=True)
def use_test_secret_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "app_secret_key", TEST_SECRET_KEY)


@pytest.fixture
def testing_session() -> Generator[sessionmaker[Session], None, None]:
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(dbapi_connection: object, _: object) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    yield factory
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def client(
    testing_session: sessionmaker[Session], tmp_path: Path
) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        with testing_session() as session:
            yield session

    storage = LocalStorage(tmp_path / "uploads", max_size_mb=1)
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_storage] = lambda: storage
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def users(testing_session: sessionmaker[Session]) -> dict[str, int]:
    with testing_session.begin() as db:
        records = [
            User(
                username="admin",
                full_name="系统管理员",
                password_hash=hash_password(ADMIN_PASSWORD),
                user_type="system_admin",
                status="active",
            ),
            User(
                username="employee",
                full_name="员工",
                password_hash=hash_password(EMPLOYEE_PASSWORD),
                user_type="employee",
                status="active",
            ),
            User(
                username="other",
                full_name="其他员工",
                password_hash=hash_password(OTHER_PASSWORD),
                user_type="employee",
                status="active",
            ),
            User(
                username="disabled",
                full_name="停用员工",
                password_hash=hash_password(OTHER_PASSWORD),
                user_type="employee",
                status="disabled",
            ),
        ]
        db.add_all(records)
        db.flush()
        return {record.username: record.id for record in records}


@pytest.fixture
def auth_headers(client: TestClient, users: dict[str, int]) -> dict[str, dict[str, str]]:
    passwords = {
        "admin": ADMIN_PASSWORD,
        "employee": EMPLOYEE_PASSWORD,
        "other": OTHER_PASSWORD,
    }
    result: dict[str, dict[str, str]] = {}
    for username, password in passwords.items():
        response = client.post(
            "/api/v1/auth/login",
            json={"username": username, "password": password},
        )
        assert response.status_code == 200
        token = response.json()["data"]["access_token"]
        result[username] = {"Authorization": f"Bearer {token}"}
    return result


@pytest.fixture
def contract_payload() -> dict[str, object]:
    return {
        "contract_number": "EF-2026-001",
        "customer_name": "测试客户",
        "signing_status": "double_signed",
        "payment_method": "monthly_30",
        "contract_total": "300.00",
    }
