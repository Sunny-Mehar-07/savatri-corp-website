"""Interactive setup utility to generate a secure .env file with hashed admin password & optional Gmail SMTP alerts."""
from __future__ import annotations

import getpass
import secrets
from pathlib import Path
from werkzeug.security import generate_password_hash

ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = ROOT / ".env"


def main() -> None:
    print("\n=== SAVATRI CORP — Secure Admin & Email Setup ===\n")
    username = input("Admin username [admin]: ").strip() or "admin"

    while True:
        password = getpass.getpass("Admin password (min 8 characters): ")
        if len(password) < 8:
            print("Password must be at least 8 characters.")
            continue
        confirm = getpass.getpass("Confirm admin password: ")
        if password != confirm:
            print("Passwords do not match. Try again.")
            continue
        break

    secret_key = secrets.token_hex(32)
    pw_hash = generate_password_hash(password, method="scrypt")

    print("\n--- Optional: Automatic Email Alerts (Gmail SMTP) ---")
    enable_email = input("Enable automatic enquiry email alerts? (y/N): ").strip().lower() in {"y", "yes"}
    smtp_enabled = "0"
    smtp_user = "sunnymehar457@gmail.com"
    smtp_pass = ""
    notify_to = "sunnymehar457@gmail.com"

    if enable_email:
        smtp_user = input("Gmail address to send FROM [sunnymehar457@gmail.com]: ").strip() or "sunnymehar457@gmail.com"
        notify_to = input("Email address to RECEIVE enquiries [sunnymehar457@gmail.com]: ").strip() or "sunnymehar457@gmail.com"
        print("Paste your 16-character Gmail App Password (spaces allowed, NOT your normal password):")
        smtp_pass = getpass.getpass("Gmail App Password: ").replace(" ", "").strip()
        if smtp_pass:
            smtp_enabled = "1"
        else:
            print("No App Password entered — email alerts left disabled for now.")

    lines = [
        "FLASK_ENV=production",
        "FLASK_DEBUG=0",
        "HOST=127.0.0.1",
        "PORT=5000",
        f"SECRET_KEY={secret_key}",
        "DATABASE_PATH=database/enquiries.db",
        f"ADMIN_USERNAME={username}",
        f"ADMIN_PASSWORD_HASH={pw_hash}",
        "SESSION_COOKIE_SECURE=0",
        "SESSION_MAX_AGE_MINUTES=240",
        "DUPLICATE_WINDOW_SECONDS=120",
        "",
        "# Automatic Email Notifications",
        f"SMTP_ENABLED={smtp_enabled}",
        "SMTP_HOST=smtp.gmail.com",
        "SMTP_PORT=587",
        "SMTP_USE_TLS=1",
        "SMTP_USE_SSL=0",
        f"SMTP_USERNAME={smtp_user}",
        f"SMTP_PASSWORD={smtp_pass}",
        f"NOTIFY_EMAIL_TO={notify_to}",
        "NOTIFY_EMAIL_FROM=",
    ]
    ENV_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\nSaved secure configuration to: {ENV_PATH}")
    print(f"Admin username: {username}")
    print(f"Email alerts:   {'ENABLED -> ' + notify_to if smtp_enabled == '1' else 'DISABLED (can enable later in .env)'}")
    print("Admin password hash stored securely (scrypt). Never commit .env!\n")
    if smtp_enabled == "1":
        print("Test email anytime with: python -m backend.notifications\n")


if __name__ == "__main__":
    main()
