from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.modules.auth.security import hash_password, normalize_username
from app.modules.users.models import User


def bootstrap_user(
    db: Session,
    *,
    username: str,
    full_name: str,
    password: str,
    user_type: str,
) -> tuple[str, bool]:
    normalized = normalize_username(username)
    existing = db.scalar(select(User).where(User.username == normalized))
    if existing is not None:
        return normalized, False

    db.add(
        User(
            username=normalized,
            full_name=full_name.strip(),
            password_hash=hash_password(password),
            user_type=user_type,
            status="active",
        )
    )
    return normalized, True


def main() -> None:
    required = {
        "INITIAL_ADMIN_USERNAME": settings.initial_admin_username,
        "INITIAL_ADMIN_NAME": settings.initial_admin_name,
        "INITIAL_ADMIN_PASSWORD": settings.initial_admin_password,
        "INITIAL_EMPLOYEE_USERNAME": settings.initial_employee_username,
        "INITIAL_EMPLOYEE_NAME": settings.initial_employee_name,
        "INITIAL_EMPLOYEE_PASSWORD": settings.initial_employee_password,
    }
    missing = [name for name, value in required.items() if not value]
    if missing:
        raise RuntimeError("缺少初始化用户配置: " + ", ".join(missing))

    assert settings.initial_admin_username is not None
    assert settings.initial_admin_name is not None
    assert settings.initial_admin_password is not None
    assert settings.initial_employee_username is not None
    assert settings.initial_employee_name is not None
    assert settings.initial_employee_password is not None

    with SessionLocal.begin() as db:
        results = (
            bootstrap_user(
                db,
                username=settings.initial_admin_username,
                full_name=settings.initial_admin_name,
                password=settings.initial_admin_password,
                user_type="system_admin",
            ),
            bootstrap_user(
                db,
                username=settings.initial_employee_username,
                full_name=settings.initial_employee_name,
                password=settings.initial_employee_password,
                user_type="employee",
            ),
        )

    for username, created in results:
        action = "created" if created else "skipped"
        print(f"{action}: {username}")


if __name__ == "__main__":
    main()
