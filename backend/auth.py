"""Authentication, password hashing, CSRF protection, and rate limiting."""
from __future__ import annotations

import hmac
import secrets
import time
from functools import wraps
from typing import Callable

from flask import current_app, jsonify, redirect, request, session
from werkzeug.security import check_password_hash

# In-memory failed login tracker: {ip: [timestamps]}
_LOGIN_ATTEMPTS: dict[str, list[float]] = {}
MAX_ATTEMPTS = 8
WINDOW_SECONDS = 600


def _client_ip() -> str:
    return request.remote_addr or "unknown"


def is_rate_limited(ip: str) -> bool:
    now = time.time()
    attempts = [ts for ts in _LOGIN_ATTEMPTS.get(ip, []) if now - ts < WINDOW_SECONDS]
    _LOGIN_ATTEMPTS[ip] = attempts
    return len(attempts) >= MAX_ATTEMPTS


def record_failed_attempt(ip: str) -> None:
    now = time.time()
    attempts = [ts for ts in _LOGIN_ATTEMPTS.get(ip, []) if now - ts < WINDOW_SECONDS]
    attempts.append(now)
    _LOGIN_ATTEMPTS[ip] = attempts


def clear_failed_attempts(ip: str) -> None:
    _LOGIN_ATTEMPTS.pop(ip, None)


def admin_credentials_configured() -> bool:
    cfg = current_app.config
    return bool(cfg.get("ADMIN_PASSWORD_HASH") or cfg.get("ADMIN_PASSWORD"))


def verify_admin_credentials(username: str, password: str) -> tuple[bool, str]:
    """Verify username and password strictly from environment configuration."""
    cfg = current_app.config
    expected_user = cfg.get("ADMIN_USERNAME", "admin")
    pw_hash = cfg.get("ADMIN_PASSWORD_HASH", "")
    pw_plain_env = cfg.get("ADMIN_PASSWORD", "")

    if not pw_hash and not pw_plain_env:
        return False, "Admin password is not configured. Run `python backend/setup_admin.py` or set ADMIN_PASSWORD_HASH in .env."

    user_ok = hmac.compare_digest(username.strip(), expected_user)
    if pw_hash:
        pw_ok = check_password_hash(pw_hash, password)
    else:
        pw_ok = hmac.compare_digest(password, pw_plain_env)

    if user_ok and pw_ok:
        return True, ""
    return False, "Invalid username or password."


def ensure_csrf_token() -> str:
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_hex(32)
        session["csrf_token"] = token
    return token


def is_authenticated() -> bool:
    if not session.get("admin_authenticated"):
        return False
    login_ts = session.get("login_ts", 0)
    max_age = current_app.config.get("SESSION_MAX_AGE_MINUTES", 240) * 60
    if time.time() - login_ts > max_age:
        session.clear()
        return False
    return True


def require_admin_api(fn: Callable) -> Callable:
    """Protect admin JSON endpoints with session auth."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not is_authenticated():
            return jsonify({"error": "Authentication required. Please log in."}), 401
        return fn(*args, **kwargs)
    return wrapper


def require_csrf(fn: Callable) -> Callable:
    """Require matching X-CSRF-Token header on state-changing admin requests."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        expected = session.get("csrf_token", "")
        provided = request.headers.get("X-CSRF-Token", "")
        if not expected or not provided or not hmac.compare_digest(expected, provided):
            return jsonify({"error": "Invalid or missing CSRF token. Please refresh the dashboard."}), 403
        return fn(*args, **kwargs)
    return wrapper


def require_admin_page(fn: Callable) -> Callable:
    """Protect admin HTML pages by redirecting unauthenticated visitors to login."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not is_authenticated():
            return redirect("/admin/login")
        return fn(*args, **kwargs)
    return wrapper
