"""REST API routes for SAVATRI CORP enquiries and admin authentication."""
from __future__ import annotations

import csv
import io
import time
from datetime import datetime
from flask import Blueprint, Response, current_app, jsonify, request, session

from . import auth, models

api_bp = Blueprint("api", __name__, url_prefix="/api")


def _get_json_body() -> dict:
    if request.is_json:
        data = request.get_json(silent=True)
        return data if isinstance(data, dict) else {}
    return {}


@api_bp.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "SAVATRI CORP API",
        "timestamp": datetime.now().isoformat(timespec="seconds"),
    })


# ---------------------------------------------------------------------------
# Public Enquiry Submission
# ---------------------------------------------------------------------------
@api_bp.post("/enquiries")
def submit_enquiry():
    payload = _get_json_body()
    if not payload:
        return jsonify({"error": "Request body must be valid JSON."}), 400

    # Lightweight honeypot spam trap
    if payload.get("website_url"):
        return jsonify({"status": "success", "message": "Thank you for your enquiry."}), 201

    cleaned, errors = models.validate_enquiry_payload(payload)
    if errors:
        return jsonify({
            "error": "Please review and correct the highlighted fields.",
            "fields": errors,
        }), 422

    db_path = current_app.config["DATABASE_PATH"]
    record, is_dup = models.create_enquiry(
        db_path=db_path,
        cleaned=cleaned,
        ip_address=request.remote_addr or "",
        duplicate_window_seconds=current_app.config["DUPLICATE_WINDOW_SECONDS"],
    )
    if is_dup:
        return jsonify({
            "error": "A similar enquiry was already submitted moments ago. Our team has received your details.",
            "duplicate": True,
            "enquiry_no": record["enquiry_no"],
        }), 409

    return jsonify({
        "status": "success",
        "message": "Thank you! Your enquiry has been registered with SAVATRI CORP.",
        "enquiry": {
            "id": record["id"],
            "enquiry_no": record["enquiry_no"],
            "customer_name": record["customer_name"],
            "enquiry_date": record["enquiry_date"],
            "enquiry_time": record["enquiry_time"],
        },
    }), 201


# ---------------------------------------------------------------------------
# Authentication Endpoints
# ---------------------------------------------------------------------------
@api_bp.post("/auth/login")
def admin_login():
    ip = request.remote_addr or "unknown"
    if auth.is_rate_limited(ip):
        return jsonify({"error": "Too many failed login attempts. Please wait 10 minutes and try again."}), 429

    payload = _get_json_body()
    username = str(payload.get("username", "")).strip()
    password = str(payload.get("password", ""))

    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    if not auth.admin_credentials_configured():
        return jsonify({
            "error": "Admin credentials are not configured yet. Run `python backend/setup_admin.py` to configure a secure password."
        }), 503

    ok, err_msg = auth.verify_admin_credentials(username, password)
    if not ok:
        auth.record_failed_attempt(ip)
        return jsonify({"error": err_msg}), 401

    auth.clear_failed_attempts(ip)
    session.clear()
    session.permanent = True
    session["admin_authenticated"] = True
    session["admin_username"] = current_app.config["ADMIN_USERNAME"]
    session["login_ts"] = time.time()
    csrf_token = auth.ensure_csrf_token()

    return jsonify({
        "status": "authenticated",
        "username": session["admin_username"],
        "csrf_token": csrf_token,
    })


@api_bp.post("/auth/logout")
@auth.require_admin_api
@auth.require_csrf
def admin_logout():
    session.clear()
    return jsonify({"status": "logged_out"})


@api_bp.get("/auth/me")
def admin_me():
    if not auth.is_authenticated():
        return jsonify({"authenticated": False}), 401
    return jsonify({
        "authenticated": True,
        "username": session.get("admin_username", "admin"),
        "csrf_token": auth.ensure_csrf_token(),
    })


# ---------------------------------------------------------------------------
# Protected Admin Enquiry Endpoints
# ---------------------------------------------------------------------------
@api_bp.get("/stats")
@auth.require_admin_api
def get_stats():
    stats = models.get_dashboard_stats(current_app.config["DATABASE_PATH"])
    return jsonify(stats)


@api_bp.get("/enquiries")
@auth.require_admin_api
def list_enquiries():
    search = request.args.get("search", "")
    status = request.args.get("status", "")
    carpet_area = request.args.get("carpet_area", "")
    source = request.args.get("source", "")
    try:
        page = int(request.args.get("page", 1))
    except ValueError:
        page = 1
    try:
        per_page = int(request.args.get("per_page", 25))
    except ValueError:
        per_page = 25

    data = models.list_enquiries(
        db_path=current_app.config["DATABASE_PATH"],
        search=search,
        status=status,
        carpet_area=carpet_area,
        source=source,
        page=page,
        per_page=per_page,
        mask_sensitive=True,
    )
    return jsonify(data)


@api_bp.get("/enquiries/export")
@auth.require_admin_api
def export_enquiries_csv():
    rows = models.fetch_enquiries_for_export(
        db_path=current_app.config["DATABASE_PATH"],
        search=request.args.get("search", ""),
        status=request.args.get("status", ""),
        carpet_area=request.args.get("carpet_area", ""),
        source=request.args.get("source", ""),
    )

    columns = [
        ("enquiry_no", "Enquiry No."),
        ("form_date", "Form Date"),
        ("enquiry_date", "Enquiry Date"),
        ("enquiry_time", "Enquiry Time"),
        ("status", "Status"),
        ("customer_name", "Customer Name"),
        ("mobile_no", "Mobile No."),
        ("email", "Email ID"),
        ("age", "Age"),
        ("occupation_text", "Occupation"),
        ("occupation_type", "Occupation Type"),
        ("business_type", "Type of Business"),
        ("company_name", "Company Name"),
        ("firm_name", "Firm Name"),
        ("pincode", "Pincode"),
        ("address", "Address"),
        ("pan_no_masked", "PAN (Masked)"),
        ("aadhar_no_masked", "Aadhar (Masked)"),
        ("info_sources", "Source of Information"),
        ("info_source_other", "Other Source"),
        ("preferred_carpet_area", "Preferred Carpet Area (sq.ft.)"),
        ("preferred_floor", "Preferred Floor"),
        ("budget", "Budget"),
        ("enquiry_source", "Submission Channel"),
        ("sourcing_manager", "Sourcing Manager"),
        ("sales_manager", "Sales Manager"),
        ("channel_partner", "Channel Partner"),
        ("office_company_name", "Partner Company"),
        ("office_mobile_no", "Partner Mobile"),
        ("office_remarks", "Remarks"),
        ("message", "Customer Message"),
    ]

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([label for _, label in columns])
    for item in rows:
        csv_row = []
        for key, _ in columns:
            val = item.get(key, "")
            if isinstance(val, list):
                val = ", ".join(val)
            csv_row.append(models.sanitize_csv_cell(val))
        writer.writerow(csv_row)

    filename = f"savatri-corp-enquiries-{datetime.now().strftime('%Y%m%d-%H%M')}.csv"
    return Response(
        buffer.getvalue(),
        mimetype="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@api_bp.get("/enquiries/<int:enquiry_id>")
@auth.require_admin_api
def get_enquiry(enquiry_id: int):
    record = models.get_enquiry_by_id(current_app.config["DATABASE_PATH"], enquiry_id)
    if not record:
        return jsonify({"error": "Enquiry not found."}), 404
    return jsonify(record)


@api_bp.put("/enquiries/<int:enquiry_id>")
@auth.require_admin_api
@auth.require_csrf
def update_enquiry(enquiry_id: int):
    payload = _get_json_body()
    record, errors = models.update_enquiry(current_app.config["DATABASE_PATH"], enquiry_id, payload)
    if errors:
        return jsonify({"error": "Invalid update values.", "fields": errors}), 422
    if not record:
        return jsonify({"error": "Enquiry not found."}), 404
    return jsonify({"status": "updated", "enquiry": record})


@api_bp.delete("/enquiries/<int:enquiry_id>")
@auth.require_admin_api
@auth.require_csrf
def delete_enquiry(enquiry_id: int):
    deleted = models.delete_enquiry(current_app.config["DATABASE_PATH"], enquiry_id)
    if not deleted:
        return jsonify({"error": "Enquiry not found."}), 404
    return jsonify({"status": "deleted", "id": enquiry_id})
