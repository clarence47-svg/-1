from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal, Self

from pydantic import Field, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL

Environment = Literal["development", "testing", "production"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "艾孚光电科技有限公司管理系统"
    app_env: Environment = "development"
    app_debug: bool = False
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    app_secret_key: str | None = None
    api_v1_prefix: str = "/api/v1"
    docs_enabled: bool | None = None
    access_token_expire_minutes: int = Field(default=480, gt=0)

    initial_admin_username: str | None = None
    initial_admin_name: str | None = None
    initial_admin_password: str | None = None
    initial_employee_username: str | None = None
    initial_employee_name: str | None = None
    initial_employee_password: str | None = None

    upload_dir: Path = Path("/app/uploads")
    max_upload_size_mb: int = Field(default=10, gt=0)

    postgres_host: str = "localhost"
    postgres_port: int = 5432
    postgres_db: str = "ef_management"
    postgres_user: str = "ef_app"
    postgres_password: str | None = None
    database_url: str | None = None

    @field_validator("database_url", mode="before")
    @classmethod
    def empty_database_url_is_none(cls, value: object) -> object:
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @field_validator("api_v1_prefix")
    @classmethod
    def validate_api_prefix(cls, value: str) -> str:
        if not value.startswith("/"):
            raise ValueError("API_V1_PREFIX 必须以 / 开头")
        return value.rstrip("/") or "/"

    @model_validator(mode="after")
    def validate_environment(self) -> Self:
        if self.docs_enabled is None:
            self.docs_enabled = self.app_env != "production"

        if self.app_env == "production":
            if self.app_debug:
                raise ValueError("生产环境禁止开启 APP_DEBUG")
            if not self.app_secret_key:
                raise ValueError("生产环境必须设置 APP_SECRET_KEY")
            if self.app_secret_key in {
                "development-only-change-me",
                "development-only-change-this-secret-key",
            }:
                raise ValueError("生产环境不得使用示例 APP_SECRET_KEY")
            if self.postgres_password == "development-only-change-me":
                raise ValueError("生产环境不得使用示例 POSTGRES_PASSWORD")
            placeholder_passwords = {
                "replace-with-strong-admin-password",
                "replace-with-strong-employee-password",
            }
            if self.initial_admin_password in placeholder_passwords:
                raise ValueError("生产环境不得使用示例 INITIAL_ADMIN_PASSWORD")
            if self.initial_employee_password in placeholder_passwords:
                raise ValueError("生产环境不得使用示例 INITIAL_EMPLOYEE_PASSWORD")

        if not self.database_url and not self.postgres_password:
            raise ValueError("未设置 DATABASE_URL 时必须设置 POSTGRES_PASSWORD")
        return self

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.database_url:
            if self.database_url.startswith("postgresql://"):
                return self.database_url.replace(
                    "postgresql://", "postgresql+psycopg://", 1
                )
            return self.database_url

        assert self.postgres_password is not None
        return URL.create(
            drivername="postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password,
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        ).render_as_string(hide_password=False)


def _format_validation_error(exc: ValidationError) -> str:
    errors = []
    for error in exc.errors(include_url=False, include_input=False):
        location = ".".join(str(part) for part in error["loc"]) or "配置"
        errors.append(f"{location}: {error['msg']}")
    return "; ".join(errors)


@lru_cache
def get_settings() -> Settings:
    try:
        return Settings()
    except ValidationError as exc:
        message = _format_validation_error(exc)
        raise RuntimeError(f"应用配置加载失败: {message}") from None


settings = get_settings()
