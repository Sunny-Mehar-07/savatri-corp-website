"""Validation, sanitization, and SQLite repository logic for SAVATRI CORP enquiries."""
from __future__ import annotations

import hashlib
import json
import re
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from .database import db_session

ALLOWED_STATUSES = ("New", "Contacted", "Site Visit", "Negotiation", "Closed", "Archived")
ALLOWED_OCCUPATION_TYPES = ("Business", "Service", "Retired", "")
ALLOWED_INFO_SOURCES = ("Online", "Website", "Google", "Facebook", "Reference", "Other")

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
PAN_RE = re.compile(r"^[A-Z]{5}[0-9]{4}[A-Z]$")
PINCODE_RE = re.compile(r"^[1-9][0-9]{5}$")
CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def clean_text(value: Any, max_len: int = 200) -> str:
    if value is None:
        return ""
    text = str(value)
    text = CONTROL_CHARS_RE.sub("", text).strip()
    text = re.sub(r"\s+", " ", text)
    return text[:max_len]


def clean_multiline(value: Any, max_len: int = 1200) -> str:
    if value is None:
        return ""
    text = str(value)
    text = CONTROL_CHARS_RE.sub("", text).strip()
    return text[:max_len]


def normalize_phone(value: Any) -> str:
    digits = re.sub(r"\D", "", str(value or ""))
    # Strip India country code +91 or leading 0 when 11-12 digits
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    return digits


def mask_aadhar(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if not digits:
        return ""
    if len(digits) <= 4:
        return "X" * len(digits)
    return f"XXXX XXXX {digits[-4:]}"


def mask_pan(value: str) -> str:
    v = (value or "").strip().upper()
    if len(v) < 4:
        return v
    return f"{v[:2]}XXXXX{v[-3:]}"


def sanitize_csv_cell(value: Any) -> str:
    text = str(value if value is not None else "")
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + text
    return text


def validate_enquiry_payload(payload: dict[str, Any]) -> tuple[dict[str, Any], dict[str, str]]:
    """Validate and sanitize an incoming enquiry submission matching the official form."""
    errors: dict[str, str] = {}

    # Customer Details
    customer_name = clean_text(payload.get("customer_name") or payload.get("name"), 120)
    if not customer_name or len(customer_name) < 2:
        errors["customer_name"] = "Please enter the customer's full name (minimum 2 characters)."

    raw_age = clean_text(payload.get("age"), 10)
    age = ""
    if raw_age:
        if not raw_age.isdigit() or not (18 <= int(raw_age) <= 100):
            errors["age"] = "Age must be a number between 18 and 100."
        else:
            age = raw_age

    occupation_text = clean_text(payload.get("occupation_text") or payload.get("occupation"), 120)

    pan_no = clean_text(payload.get("pan_no"), 20).upper()
    if pan_no and not PAN_RE.match(pan_no):
        errors["pan_no"] = "Enter a valid 10-character PAN (e.g., ABCDE1234F) or leave blank."

    raw_aadhar = clean_text(payload.get("aadhar_no"), 20)
    aadhar_digits = re.sub(r"\D", "", raw_aadhar)
    if raw_aadhar and len(aadhar_digits) != 12:
        errors["aadhar_no"] = "Aadhar number must be exactly 12 digits or leave blank."
    aadhar_no = aadhar_digits

    raw_mobile = clean_text(payload.get("mobile_no") or payload.get("phone"), 24)
    mobile_no = normalize_phone(raw_mobile)
    if not mobile_no or len(mobile_no) != 10 or mobile_no[0] not in "6789":
        errors["mobile_no"] = "Please enter a valid 10-digit Indian mobile number."

    email = clean_text(payload.get("email"), 150).lower()
    if email and not EMAIL_RE.match(email):
        errors["email"] = "Please enter a valid email address."

    pincode = clean_text(payload.get("pincode"), 10)
    if pincode and not PINCODE_RE.match(pincode):
        errors["pincode"] = "Please enter a valid 6-digit pincode."

    address = clean_multiline(payload.get("address"), 500)

    # Professional Details
    occupation_type = clean_text(payload.get("occupation_type"), 30)
    if occupation_type and occupation_type not in ALLOWED_OCCUPATION_TYPES:
        occupation_type = ""

    business_type = clean_text(payload.get("business_type"), 120)
    company_name = clean_text(payload.get("company_name"), 140)
    firm_name = clean_text(payload.get("firm_name"), 140)

    # Source of Information
    raw_sources = payload.get("info_sources")
    if isinstance(raw_sources, str):
        raw_sources = [s.strip() for s in raw_sources.split(",") if s.strip()]
    elif not isinstance(raw_sources, list):
        raw_sources = []
    info_sources = [s for s in raw_sources if isinstance(s, str) and s.strip() in ALLOWED_INFO_SOURCES]
    # Deduplicate while preserving order
    info_sources = list(dict.fromkeys(info_sources))
    info_source_other = clean_text(payload.get("info_source_other"), 120)

    # Residential Space Details
    preferred_carpet_area = clean_text(payload.get("preferred_carpet_area"), 60)
    preferred_floor = clean_text(payload.get("preferred_floor"), 60)
    budget = clean_text(payload.get("budget"), 80)

    # Optional Office / Referral Details (normally managed in Admin, accepted if provided)
    sourcing_manager = clean_text(payload.get("sourcing_manager"), 120)
    sales_manager = clean_text(payload.get("sales_manager"), 120)
    channel_partner = clean_text(payload.get("channel_partner"), 120)
    office_company_name = clean_text(payload.get("office_company_name"), 140)
    office_mobile_raw = clean_text(payload.get("office_mobile_no"), 24)
    office_mobile_no = normalize_phone(office_mobile_raw) if office_mobile_raw else ""
    if office_mobile_raw and len(office_mobile_no) != 10:
        errors["office_mobile_no"] = "Office/Partner mobile must be 10 digits or leave blank."
    office_remarks = clean_multiline(payload.get("office_remarks"), 800)

    # Extra message / enquiry source
    message = clean_multiline(payload.get("message"), 1000)
    enquiry_source = clean_text(payload.get("enquiry_source"), 80) or "Website Enquiry Popup"

    raw_form_date = clean_text(payload.get("form_date"), 20)
    now = datetime.now()
    if raw_form_date and re.match(r"^\d{4}-\d{2}-\d{2}$", raw_form_date):
        form_date = raw_form_date
    else:
        form_date = now.strftime("%Y-%m-%d")

    fingerprint_src = f"{mobile_no}|{customer_name.lower()}|{preferred_carpet_area.lower()}|{budget.lower()}"
    fingerprint = hashlib.sha256(fingerprint_src.encode("utf-8")).hexdigest()

    cleaned = {
        "customer_name": customer_name,
        "age": age,
        "occupation_text": occupation_text,
        "pan_no": pan_no,
        "aadhar_no": aadhar_no,
        "mobile_no": mobile_no,
        "email": email,
        "pincode": pincode,
        "address": address,
        "occupation_type": occupation_type,
        "business_type": business_type,
        "company_name": company_name,
        "firm_name": firm_name,
        "info_sources": json.dumps(info_sources),
        "info_source_other": info_source_other,
        "preferred_carpet_area": preferred_carpet_area,
        "preferred_floor": preferred_floor,
        "budget": budget,
        "sourcing_manager": sourcing_manager,
        "sales_manager": sales_manager,
        "channel_partner": channel_partner,
        "office_company_name": office_company_name,
        "office_mobile_no": office_mobile_no,
        "office_remarks": office_remarks,
        "message": message,
        "form_date": form_date,
        "enquiry_date": now.strftime("%Y-%m-%d"),
        "enquiry_time": now.strftime("%H:%M:%S"),
        "enquiry_source": enquiry_source,
        "submission_fingerprint": fingerprint,
    }
    return cleaned, errors


def _generate_enquiry_no(conn: sqlite3.Connection) -> str:
    year = datetime.now().strftime("%Y")
    row = conn.execute(
        "SELECT enquiry_no FROM enquiries WHERE enquiry_no LIKE ? ORDER BY id DESC LIMIT 1",
        (f"SC-{year}-%",),
    ).fetchone()
    if row and row["enquiry_no"]:
        try:
            seq = int(row["enquiry_no"].split("-")[-1]) + 1
        except ValueError:
            seq = 1
    else:
        seq = 1
    return f"SC-{year}-{seq:04d}"


def serialize_row(row: sqlite3.Row, mask_sensitive: bool = False) -> dict[str, Any]:
    data = dict(row)
    try:
        data["info_sources"] = json.loads(data.get("info_sources") or "[]")
    except json.JSONDecodeError:
        data["info_sources"] = []
    if mask_sensitive:
        data["aadhar_no_masked"] = mask_aadhar(data.get("aadhar_no", ""))
        data["pan_no_masked"] = mask_pan(data.get("pan_no", ""))
        data.pop("aadhar_no", None)
        data.pop("pan_no", None)
    data.pop("submission_fingerprint", None)
    return data


def create_enquiry(
    db_path: Path,
    cleaned: dict[str, Any],
    ip_address: str = "",
    duplicate_window_seconds: int = 120,
) -> tuple[dict[str, Any] | None, bool]:
    """Insert a new enquiry. Returns (record, is_duplicate)."""
    cutoff = (datetime.now() - timedelta(seconds=duplicate_window_seconds)).strftime("%Y-%m-%d %H:%M:%S")
    with db_session(db_path) as conn:
        dup = conn.execute(
            """
            SELECT id, enquiry_no FROM enquiries
            WHERE submission_fingerprint = ? AND created_at >= ?
            LIMIT 1
            """,
            (cleaned["submission_fingerprint"], cutoff),
        ).fetchone()
        if dup:
            return {"id": dup["id"], "enquiry_no": dup["enquiry_no"]}, True

        enquiry_no = _generate_enquiry_no(conn)
        cursor = conn.execute(
            """
            INSERT INTO enquiries (
                enquiry_no, customer_name, age, occupation_text, pan_no, aadhar_no,
                mobile_no, email, pincode, address,
                occupation_type, business_type, company_name, firm_name,
                info_sources, info_source_other,
                preferred_carpet_area, preferred_floor, budget,
                sourcing_manager, sales_manager, channel_partner,
                office_company_name, office_mobile_no, office_remarks,
                message, form_date, enquiry_date, enquiry_time,
                enquiry_source, status, ip_address, submission_fingerprint
            ) VALUES (
                ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?,
                ?, ?, ?, ?,
                ?, ?,
                ?, ?, ?,
                ?, ?, ?,
                ?, ?, ?,
                ?, ?, ?, ?,
                ?, 'New', ?, ?
            )
            """,
            (
                enquiry_no,
                cleaned["customer_name"],
                cleaned["age"],
                cleaned["occupation_text"],
                cleaned["pan_no"],
                cleaned["aadhar_no"],
                cleaned["mobile_no"],
                cleaned["email"],
                cleaned["pincode"],
                cleaned["address"],
                cleaned["occupation_type"],
                cleaned["business_type"],
                cleaned["company_name"],
                cleaned["firm_name"],
                cleaned["info_sources"],
                cleaned["info_source_other"],
                cleaned["preferred_carpet_area"],
                cleaned["preferred_floor"],
                cleaned["budget"],
                cleaned["sourcing_manager"],
                cleaned["sales_manager"],
                cleaned["channel_partner"],
                cleaned["office_company_name"],
                cleaned["office_mobile_no"],
                cleaned["office_remarks"],
                cleaned["message"],
                cleaned["form_date"],
                cleaned["enquiry_date"],
                cleaned["enquiry_time"],
                cleaned["enquiry_source"],
                ip_address[:64],
                cleaned["submission_fingerprint"],
            ),
        )
        new_id = cursor.lastrowid
        row = conn.execute("SELECT * FROM enquiries WHERE id = ?", (new_id,)).fetchone()
        return serialize_row(row, mask_sensitive=True), False


def list_enquiries(
    db_path: Path,
    search: str = "",
    status: str = "",
    carpet_area: str = "",
    source: str = "",
    page: int = 1,
    per_page: int = 25,
    mask_sensitive: bool = True,
) -> dict[str, Any]:
    clauses: list[str] = []
    params: list[Any] = []

    if search:
        like = f"%{clean_text(search, 100)}%"
        clauses.append(
            "(customer_name LIKE ? OR mobile_no LIKE ? OR email LIKE ? OR enquiry_no LIKE ? OR company_name LIKE ?)"
        )
        params.extend([like, like, like, like, like])

    if status and status in ALLOWED_STATUSES:
        clauses.append("status = ?")
        params.append(status)

    if carpet_area:
        clauses.append("preferred_carpet_area LIKE ?")
        params.append(f"%{clean_text(carpet_area, 40)}%")

    if source:
        clauses.append("(info_sources LIKE ? OR enquiry_source LIKE ?)")
        s = f"%{clean_text(source, 40)}%"
        params.extend([s, s])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    page = max(1, page)
    per_page = max(1, min(100, per_page))
    offset = (page - 1) * per_page

    with db_session(db_path) as conn:
        total = conn.execute(
            f"SELECT COUNT(*) AS cnt FROM enquiries {where_sql}", params
        ).fetchone()["cnt"]
        rows = conn.execute(
            f"""
            SELECT * FROM enquiries {where_sql}
            ORDER BY id DESC
            LIMIT ? OFFSET ?
            """,
            [*params, per_page, offset],
        ).fetchall()

    return {
        "items": [serialize_row(r, mask_sensitive=mask_sensitive) for r in rows],
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": max(1, (total + per_page - 1) // per_page),
    }


def get_enquiry_by_id(db_path: Path, enquiry_id: int) -> dict[str, Any] | None:
    with db_session(db_path) as conn:
        row = conn.execute("SELECT * FROM enquiries WHERE id = ?", (enquiry_id,)).fetchone()
        if not row:
            return None
        return serialize_row(row, mask_sensitive=False)


def update_enquiry(db_path: Path, enquiry_id: int, payload: dict[str, Any]) -> tuple[dict[str, Any] | None, dict[str, str]]:
    errors: dict[str, str] = {}
    updates: list[str] = []
    params: list[Any] = []

    if "status" in payload:
        status = clean_text(payload.get("status"), 30)
        if status not in ALLOWED_STATUSES:
            errors["status"] = f"Status must be one of: {', '.join(ALLOWED_STATUSES)}"
        else:
            updates.append("status = ?")
            params.append(status)

    editable_office_fields = {
        "sourcing_manager": 120,
        "sales_manager": 120,
        "channel_partner": 120,
        "office_company_name": 140,
        "office_remarks": 800,
        "preferred_carpet_area": 60,
        "preferred_floor": 60,
        "budget": 80,
    }
    for field, max_len in editable_office_fields.items():
        if field in payload:
            val = clean_multiline(payload.get(field), max_len) if field == "office_remarks" else clean_text(payload.get(field), max_len)
            updates.append(f"{field} = ?")
            params.append(val)

    if "office_mobile_no" in payload:
        raw = clean_text(payload.get("office_mobile_no"), 24)
        norm = normalize_phone(raw) if raw else ""
        if raw and len(norm) != 10:
            errors["office_mobile_no"] = "Office/Partner mobile must be 10 digits or empty."
        else:
            updates.append("office_mobile_no = ?")
            params.append(norm)

    if errors:
        return None, errors

    if not updates:
        return get_enquiry_by_id(db_path, enquiry_id), {}

    updates.append("updated_at = datetime('now', 'localtime')")
    params.append(enquiry_id)

    with db_session(db_path) as conn:
        cur = conn.execute(
            f"UPDATE enquiries SET {', '.join(updates)} WHERE id = ?",
            params,
        )
        if cur.rowcount == 0:
            return None, {}
        row = conn.execute("SELECT * FROM enquiries WHERE id = ?", (enquiry_id,)).fetchone()
        return serialize_row(row, mask_sensitive=False), {}


def delete_enquiry(db_path: Path, enquiry_id: int) -> bool:
    with db_session(db_path) as conn:
        cur = conn.execute("DELETE FROM enquiries WHERE id = ?", (enquiry_id,))
        return cur.rowcount > 0


def get_dashboard_stats(db_path: Path) -> dict[str, Any]:
    today = datetime.now().strftime("%Y-%m-%d")
    with db_session(db_path) as conn:
        total = conn.execute("SELECT COUNT(*) AS c FROM enquiries").fetchone()["c"]
        today_count = conn.execute(
            "SELECT COUNT(*) AS c FROM enquiries WHERE enquiry_date = ?", (today,)
        ).fetchone()["c"]
        status_rows = conn.execute(
            "SELECT status, COUNT(*) AS c FROM enquiries GROUP BY status"
        ).fetchall()
        area_rows = conn.execute(
            "SELECT preferred_carpet_area, COUNT(*) AS c FROM enquiries GROUP BY preferred_carpet_area ORDER BY c DESC LIMIT 6"
        ).fetchall()
        source_rows = conn.execute("SELECT info_sources FROM enquiries").fetchall()

    by_status = {s: 0 for s in ALLOWED_STATUSES}
    for r in status_rows:
        by_status[r["status"]] = r["c"]

    by_source: dict[str, int] = {}
    for r in source_rows:
        try:
            srcs = json.loads(r["info_sources"] or "[]")
        except json.JSONDecodeError:
            srcs = []
        for s in srcs:
            by_source[s] = by_source.get(s, 0) + 1

    return {
        "total": total,
        "today": today_count,
        "new": by_status["New"],
        "contacted": by_status["Contacted"],
        "site_visit": by_status["Site Visit"],
        "negotiation": by_status["Negotiation"],
        "closed": by_status["Closed"],
        "archived": by_status["Archived"],
        "by_status": by_status,
        "by_carpet_area": [
            {"label": r["preferred_carpet_area"] or "Not specified", "count": r["c"]}
            for r in area_rows
        ],
        "by_source": by_source,
    }


def fetch_enquiries_for_export(
    db_path: Path,
    search: str = "",
    status: str = "",
    carpet_area: str = "",
    source: str = "",
) -> list[dict[str, Any]]:
    data = list_enquiries(
        db_path=db_path,
        search=search,
        status=status,
        carpet_area=carpet_area,
        source=source,
        page=1,
        per_page=100,
        mask_sensitive=True,
    )
    # Fetch all matching rows cleanly for large exports
    clauses: list[str] = []
    params: list[Any] = []
    if search:
        like = f"%{clean_text(search, 100)}%"
        clauses.append("(customer_name LIKE ? OR mobile_no LIKE ? OR email LIKE ? OR enquiry_no LIKE ?)")
        params.extend([like, like, like, like])
    if status and status in ALLOWED_STATUSES:
        clauses.append("status = ?")
        params.append(status)
    if carpet_area:
        clauses.append("preferred_carpet_area LIKE ?")
        params.append(f"%{clean_text(carpet_area, 40)}%")
    if source:
        clauses.append("(info_sources LIKE ? OR enquiry_source LIKE ?)")
        s = f"%{clean_text(source, 40)}%"
        params.extend([s, s])
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with db_session(db_path) as conn:
        rows = conn.execute(
            f"SELECT * FROM enquiries {where_sql} ORDER BY id DESC", params
        ).fetchall()
    return [serialize_row(r, mask_sensitive=True) for r in rows]
