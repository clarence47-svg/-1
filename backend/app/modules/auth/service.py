from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppException
from app.modules.auth.security import (
    create_access_token,
    hash_password,
    normalize_username,
    verify_password,
)
from app.modules.users.models import User


def authenticate_user(db: Session, username: str, password: str) -> User:
    normalized = normalize_username(username)
    user = db.scalar(select(User).where(User.username == normalized))
    if user is None or not verify_password(password, user.password_hash):
        raise AppException(
            status_code=401,
            code="INVALID_CREDENTIALS",
            message="用户名或密码错误",
        )
    if user.status != "active":
        raise AppException(
            status_code=403,
            code="ACCOUNT_DISABLED",
            message="账号已停用",
        )
    return user


def login(db: Session, username: str, password: str) -> tuple[User, str, int]:
    user = authenticate_user(db, username, password)
    token, expires_in = create_access_token(user.id)
    return user, token, expires_in


def change_password(
    db: Session, user: User, current_password: str, new_password: str
) -> None:
    if not verify_password(current_password, user.password_hash):
        raise AppException(
            status_code=401,
            code="INVALID_CREDENTIALS",
            message="当前密码错误",
        )

    new_hash = hash_password(new_password)
    try:
        user.password_hash = new_hash
        db.commit()
    except Exception:
        db.rollback()
        raise
