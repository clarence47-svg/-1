from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.dependencies import CurrentUser
from app.modules.auth.schemas import ChangePasswordRequest, LoginData, LoginRequest
from app.modules.auth.service import change_password, login
from app.modules.users.schemas import UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login")
def login_endpoint(
    payload: LoginRequest,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    user, token, expires_in = login(db, payload.username, payload.password)
    data = LoginData(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )
    return {"success": True, "data": data}


@router.get("/me")
def me(current_user: CurrentUser) -> dict[str, object]:
    return {
        "success": True,
        "data": UserResponse.model_validate(current_user),
    }


@router.post("/change-password")
def change_password_endpoint(
    payload: ChangePasswordRequest,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    change_password(
        db,
        current_user,
        payload.current_password,
        payload.new_password,
    )
    return {"success": True, "data": {"message": "密码修改成功"}}
