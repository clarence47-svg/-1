from typing import Annotated

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import ExpiredSignatureError, InvalidTokenError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppException
from app.db.session import get_db
from app.modules.users.models import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppException(
            status_code=401,
            code="TOKEN_INVALID",
            message="认证凭据无效",
        )
    if not settings.app_secret_key:
        raise RuntimeError("APP_SECRET_KEY 未配置，无法验证访问令牌")

    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.app_secret_key,
            algorithms=["HS256"],
            options={"require": ["sub", "type", "iat", "exp", "jti"]},
        )
        if payload.get("type") != "access":
            raise InvalidTokenError("invalid token type")
        user_id = int(payload["sub"])
    except ExpiredSignatureError as exc:
        raise AppException(
            status_code=401,
            code="TOKEN_EXPIRED",
            message="访问令牌已过期",
        ) from exc
    except (InvalidTokenError, KeyError, TypeError, ValueError) as exc:
        raise AppException(
            status_code=401,
            code="TOKEN_INVALID",
            message="访问令牌无效",
        ) from exc

    user = db.get(User, user_id)
    if user is None:
        raise AppException(
            status_code=401,
            code="TOKEN_INVALID",
            message="访问令牌无效",
        )
    if user.status != "active":
        raise AppException(
            status_code=403,
            code="ACCOUNT_DISABLED",
            message="账号已停用",
        )
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
