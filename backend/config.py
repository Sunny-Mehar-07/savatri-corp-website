"""Environment-driven application configuration for SAVATRI CORP."""
from __future__ import annotations

import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_int(value: str | None, default: int) -> int:
    try:
        return int(value) if value is not None else default
    except ValueError:
        return default


class Config:
    """Base configuration loaded strictly from environment variables."""

    BASE_DIR: Path = BASE_DIR
    FRONTEND_DIR: Path = BASE_DIR / "frontend"
    ADMIN_DIR: Path = BASE_DIR / "admin"

    # Never fall back to a weak hardcoded secret; generate ephemeral key if absent.
    SECRET_KEY: str = os.getenv("SECRET_KEY") or secrets.token_hex(32)
    SECRET_KEY_IS_EPHEMERAL: bool = not bool(os.getenv("SECRET_KEY"))

    DATABASE_PATH: Path = (
        Path(os.getenv("DATABASE_PATH"))
        if os.getenv("DATABASE_PATH") and Path(os.getenv("DATABASE_PATH")).is_absolute()
        else BASE_DIR / (os.getenv("DATABASE_PATH") or "database/enquiries.db")
    )

    FLASK_DEBUG: bool = _parse_bool(os.getenv("FLASK_DEBUG"), default=False)
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = _parse_int(os.getenv("PORT"), 5000)

    # Admin auth configuration (NO hardcoded passwords!)
    ADMIN_USERNAME: str = os.getenv("ADMIN_USERNAME", "admin").strip()
    ADMIN_PASSWORD_HASH: str = os.getenv("ADMIN_PASSWORD_HASH", "").strip()
    ADMIN_PASSWORD: str = os.getenv("ADMIN_PASSWORD", "")

    SESSION_COOKIE_SECURE: bool = _parse_bool(os.getenv("SESSION_COOKIE_SECURE"), default=False)
    SESSION_COOKIE_HTTPONLY: bool = True
    SESSION_COOKIE_SAMESITE: str = "Lax"
    SESSION_MAX_AGE_MINUTES: int = max(15, _parse_int(os.getenv("SESSION_MAX_AGE_MINUTES"), 240))

    DUPLICATE_WINDOW_SECONDS: int = max(10, _parse_int(os.getenv("DUPLICATE_WINDOW_SECONDS"), 120))
    MAX_CONTENT_LENGTH: int = 1 * 1024 * 1024  # 1 MB request limit

    ALLOWED_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
        if origin.strip()
    ]

    # Automatic Email Notifications (Gmail SMTP or any standard SMTP)
    SMTP_ENABLED: bool = _parse_bool(os.getenv("SMTP_ENABLED"), default=False)
    SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    SMTP_PORT: int = _parse_int(os.getenv("SMTP_PORT"), 587)
    SMTP_USE_TLS: bool = _parse_bool(os.getenv("SMTP_USE_TLS"), default=True)
    SMTP_USE_SSL: bool = _parse_bool(os.getenv("SMTP_USE_SSL"), default=False)
    SMTP_USERNAME: str = os.getenv("SMTP_USERNAME", "").strip()
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "").strip()
    NOTIFY_EMAIL_TO: str = os.getenv("NOTIFY_EMAIL_TO", "sunnymehar457@gmail.com").strip()
    NOTIFY_EMAIL_FROM: str = os.getenv("NOTIFY_EMAIL_FROM", "").strip()
