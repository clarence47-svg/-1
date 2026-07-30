from __future__ import annotations

import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from pwdlib import PasswordHash

from app.core.config import settings
from app.core.exceptions import AppException

ALGORITHM = "HS256"
password_hash = PasswordHash.recommended()


def normalize_username(username: str) -> str:
    return username.strip().lower()


def validate_password_strength(password: str) -> None:
    if len(password) < 12 or not password.strip():
        raise AppException(
            status_code=422,
            code="WEAK_PASSWORD",
            message="密码至少需要12位且不能为纯空格",
        )

    lowered = password.lower()
    weak_fragments = ("password", "123456", "qwerty", "letmein", "admin")
    character_classes = sum(
        bool(re.search(pattern, password))
        for pattern in (r"[a-z]", r"[A-Z]", r"[0-9]", r"[^A-Za-z0-9]")
    )
    if any(fragment in lowered for fragment in weak_fragments) or character_classes < 3:
        raise AppException(
            status_code=422,
            code="WEAK_PASSWORD",
            message="密码强度不足",
        )


def hash_password(password: str) -> str:
    validate_password_strength(password)
    return password_hash.hash(password)


def verify_password(password: str, encoded_hash: str) -> bool:
    try:
        return password_hash.verify(password, encoded_hash)
    except Exception:
        return False


def create_access_token(user_id: int) -> tuple[str, int]:
    if not settings.app_secret_key:
        raise RuntimeError("APP_SECRET_KEY 未配置，无法签发访问令牌")

    now = datetime.now(UTC)
    expires_in = settings.access_token_expire_minutes * 60
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "type": "access",
        "iat": now,
        "exp": now + timedelta(seconds=expires_in),
        "jti": str(uuid.uuid4()),
    }
    return jwt.encode(payload, settings.app_secret_key, algorithm=ALGORITHM), expires_in
