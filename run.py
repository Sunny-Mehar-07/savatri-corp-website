"""Single entry point to run the SAVATRI CORP Flask application."""
from backend.app import app
from backend.config import Config

if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("  SAVATRI CORP — Luxury Real Estate Platform")
    print(f"  Public Site:     http://{Config.HOST}:{Config.PORT}/")
    print(f"  Admin Login:     http://{Config.HOST}:{Config.PORT}/admin/login")
    if Config.SECRET_KEY_IS_EPHEMERAL:
        print("  [NOTE] Using ephemeral SECRET_KEY. Run `python backend/setup_admin.py` to persist .env.")
    if not (Config.ADMIN_PASSWORD_HASH or Config.ADMIN_PASSWORD):
        print("  [NOTE] Admin credentials not configured yet. Run `python backend/setup_admin.py`.")
    if Config.SMTP_ENABLED and Config.SMTP_USERNAME and Config.SMTP_PASSWORD:
        print(f"  Email Alerts:    ENABLED -> {Config.NOTIFY_EMAIL_TO}")
    else:
        print(f"  Email Alerts:    NOT CONFIGURED (set SMTP_* in .env for {Config.NOTIFY_EMAIL_TO})")
    print("=" * 60 + "\n")
    app.run(host=Config.HOST, port=Config.PORT, debug=Config.FLASK_DEBUG)
