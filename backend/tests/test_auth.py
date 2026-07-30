from datetime import UTC, datetime, timedelta

import jwt
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.modules.users.models import User
from tests.conftest import ADMIN_PASSWORD, EMPLOYEE_PASSWORD, OTHER_PASSWORD


def test_admin_and_employee_login_success(
    client: TestClient, users: dict[str, int]
) -> None:
    for username, password, user_type in (
        ("admin", ADMIN_PASSWORD, "system_admin"),
        ("employee", EMPLOYEE_PASSWORD, "employee"),
    ):
        response = client.post(
            "/api/v1/auth/login",
            json={"username": f"  {username.upper()}  ", "password": password},
        )
        assert response.status_code == 200
        data = response.json()["data"]
        assert data["token_type"] == "bearer"
        assert data["expires_in"] == 28800
        assert data["user"]["user_type"] == user_type
        assert "password_hash" not in data["user"]


def test_wrong_password_and_unknown_username_share_error(
    client: TestClient, users: dict[str, int]
) -> None:
    responses = [
        client.post(
            "/api/v1/auth/login",
            json={"username": "employee", "password": "WrongAccess!2026"},
        ),
        client.post(
            "/api/v1/auth/login",
            json={"username": "missing", "password": "WrongAccess!2026"},
        ),
    ]
    assert {response.status_code for response in responses} == {401}
    assert {response.json()["message"] for response in responses} == {
        "用户名或密码错误"
    }
    assert {response.json()["code"] for response in responses} == {
        "INVALID_CREDENTIALS"
    }


def test_disabled_user_cannot_login(client: TestClient, users: dict[str, int]) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"username": "disabled", "password": OTHER_PASSWORD},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "ACCOUNT_DISABLED"


def test_protected_contract_route_requires_authentication(client: TestClient) -> None:
    response = client.get("/api/v1/contracts")
    assert response.status_code == 401
    assert response.json()["code"] == "TOKEN_INVALID"


def test_me_never_returns_password_hash(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
) -> None:
    response = client.get("/api/v1/auth/me", headers=auth_headers["employee"])
    assert response.status_code == 200
    assert response.json()["data"]["username"] == "employee"
    assert "password_hash" not in response.text


def test_access_token_claims_and_invalid_token_errors(
    client: TestClient,
    users: dict[str, int],
) -> None:
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "employee", "password": EMPLOYEE_PASSWORD},
    )
    token = login.json()["data"]["access_token"]
    payload = jwt.decode(token, settings.app_secret_key, algorithms=["HS256"])
    assert {"sub", "type", "iat", "exp", "jti"} <= payload.keys()
    assert payload["type"] == "access"

    now = datetime.now(UTC)
    expired_token = jwt.encode(
        {
            "sub": str(users["employee"]),
            "type": "access",
            "iat": now - timedelta(minutes=2),
            "exp": now - timedelta(minutes=1),
            "jti": "expired-test-token",
        },
        settings.app_secret_key,
        algorithm="HS256",
    )
    expired = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert expired.status_code == 401
    assert expired.json()["code"] == "TOKEN_EXPIRED"

    missing_claims_token = jwt.encode(
        {
            "sub": str(users["employee"]),
            "type": "access",
            "exp": now + timedelta(minutes=1),
        },
        settings.app_secret_key,
        algorithm="HS256",
    )
    invalid = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {missing_claims_token}"},
    )
    assert invalid.status_code == 401
    assert invalid.json()["code"] == "TOKEN_INVALID"


def test_disabled_user_with_existing_token_is_rejected(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    testing_session: sessionmaker[Session],
) -> None:
    with testing_session.begin() as db:
        user = db.get(User, users["employee"])
        assert user is not None
        user.status = "disabled"

    response = client.get("/api/v1/contracts", headers=auth_headers["employee"])
    assert response.status_code == 403
    assert response.json()["code"] == "ACCOUNT_DISABLED"


def test_change_password_success_and_old_password_rejected(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
) -> None:
    new_password = "RenewedAccess!2026"
    response = client.post(
        "/api/v1/auth/change-password",
        headers=auth_headers["employee"],
        json={
            "current_password": EMPLOYEE_PASSWORD,
            "new_password": new_password,
        },
    )
    assert response.status_code == 200
    assert client.post(
        "/api/v1/auth/login",
        json={"username": "employee", "password": EMPLOYEE_PASSWORD},
    ).status_code == 401
    assert client.post(
        "/api/v1/auth/login",
        json={"username": "employee", "password": new_password},
    ).status_code == 200


def test_change_password_rejects_wrong_old_and_weak_new_password(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
) -> None:
    wrong_old = client.post(
        "/api/v1/auth/change-password",
        headers=auth_headers["employee"],
        json={
            "current_password": "WrongAccess!2026",
            "new_password": "RenewedAccess!2026",
        },
    )
    assert wrong_old.status_code == 401
    assert wrong_old.json()["code"] == "INVALID_CREDENTIALS"

    weak = client.post(
        "/api/v1/auth/change-password",
        headers=auth_headers["employee"],
        json={
            "current_password": EMPLOYEE_PASSWORD,
            "new_password": "password123!",
        },
    )
    assert weak.status_code == 422
    assert weak.json()["code"] == "WEAK_PASSWORD"
