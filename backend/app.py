"""Flask application factory and static routing for SAVATRI CORP."""
from __future__ import annotations

import os
from pathlib import Path

from flask import Flask, abort, jsonify, send_from_directory

from .config import Config
from .database import init_db
from .routes import api_bp


def create_app(config_overrides: dict | None = None) -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)

    if config_overrides:
        app.config.update(config_overrides)

    # Database configuration for Vercel and local development
    if os.environ.get("VERCEL"):
        app.config["DATABASE_PATH"] = "/tmp/savatri_enquiries.db"

    # Initialize database
    init_db(Path(app.config["DATABASE_PATH"]))

    # Register public REST API blueprint
    app.register_blueprint(api_bp)

    frontend_dir = Path(app.config["FRONTEND_DIR"])

    # Security headers on every response
    @app.after_request
    def apply_security_headers(response):
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        return response

    # Block direct HTTP access to internal folders/files
    @app.route("/database/<path:_>")
    @app.route("/backend/<path:_>")
    @app.route("/.env")
    def block_sensitive(_=None):
        abort(404)

    # Frontend pages and assets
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

    # Error handlers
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