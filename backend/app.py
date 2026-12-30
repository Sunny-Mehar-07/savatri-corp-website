"""Flask application factory and page/static routing for SAVATRI CORP."""
from __future__ import annotations

from datetime import timedelta
from pathlib import Path
from flask import Flask, abort, jsonify, redirect, send_from_directory

from . import auth
from .config import Config
from .database import init_db
from .routes import api_bp


def create_app(config_overrides: dict | None = None) -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    if config_overrides:
        app.config.update(config_overrides)

    app.permanent_session_lifetime = timedelta(minutes=app.config["SESSION_MAX_AGE_MINUTES"])

    # Ensure database & schema exist
    init_db(Path(app.config["DATABASE_PATH"]))

    # Register REST API blueprint
    app.register_blueprint(api_bp)

    frontend_dir = Path(app.config["FRONTEND_DIR"])
    admin_dir = Path(app.config["ADMIN_DIR"])

    # Security headers on every response
    @app.after_request
    def apply_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        return response

    # Prevent accidental public access to DB/env/backend paths
    @app.route("/database/<path:_>")
    @app.route("/backend/<path:_>")
    @app.route("/.env")
    def block_sensitive(_=None):
        abort(404)

    # ---- Frontend Pages & Assets ----
    @app.get("/")
    def index():
        return send_from_directory(frontend_dir, "index.html")

    @app.get("/css/<path:filename>")
    def frontend_css(filename: str):
        return send_from_directory(frontend_dir / "css", filename)

    @app.get("/js/<path:filename>")
    def frontend_js(filename: str):
        return send_from_directory(frontend_dir / "js", filename)

    @app.get("/assets/<path:filename>")
    def frontend_assets(filename: str):
        return send_from_directory(frontend_dir / "assets", filename)

    # ---- Admin Panel Pages & Assets ----
    @app.get("/admin/login")
    def admin_login_page():
        if auth.is_authenticated():
            return redirect("/admin/dashboard")
        return send_from_directory(admin_dir, "login.html")

    @app.get("/admin")
    @app.get("/admin/")
    def admin_root():
        if auth.is_authenticated():
            return redirect("/admin/dashboard")
        return redirect("/admin/login")

    @app.get("/admin/dashboard")
    @auth.require_admin_page
    def admin_dashboard_page():
        return send_from_directory(admin_dir, "dashboard.html")

    @app.get("/admin/css/<path:filename>")
    def admin_css(filename: str):
        return send_from_directory(admin_dir / "css", filename)

    @app.get("/admin/js/<path:filename>")
    def admin_js(filename: str):
        return send_from_directory(admin_dir / "js", filename)

    # ---- Clean Error Handlers ----
    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Resource not found."}), 404

    @app.errorhandler(413)
    def payload_too_large(_err):
        return jsonify({"error": "Request payload is too large."}), 413

    @app.errorhandler(500)
    def server_error(_err):
        return jsonify({"error": "An unexpected server error occurred."}), 500

    return app


app = create_app()
