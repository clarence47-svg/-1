import pytest

from app.core.config import get_settings


def test_configuration_error_does_not_expose_secret(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret = "must-not-appear-in-error-output"
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("APP_DEBUG", "true")
    monkeypatch.setenv("APP_SECRET_KEY", secret)
    monkeypatch.setenv("POSTGRES_PASSWORD", secret)
    get_settings.cache_clear()

    with pytest.raises(RuntimeError) as exc_info:
        get_settings()

    assert "生产环境禁止开启 APP_DEBUG" in str(exc_info.value)
    assert secret not in str(exc_info.value)
    assert exc_info.value.__suppress_context__ is True
    get_settings.cache_clear()
