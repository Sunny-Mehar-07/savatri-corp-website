"""Asynchronous email notifications for new SAVATRI CORP enquiries."""
from __future__ import annotations

import html
import logging
import smtplib
import threading
from email.message import EmailMessage
from typing import Any

from flask import Flask

logger = logging.getLogger(__name__)


def smtp_is_configured(cfg: dict[str, Any]) -> bool:
    """Return True only when SMTP notifications are explicitly configured."""
    return bool(
        cfg.get("SMTP_ENABLED")
        and cfg.get("SMTP_HOST")
        and cfg.get("SMTP_USERNAME")
        and cfg.get("SMTP_PASSWORD")
        and cfg.get("NOTIFY_EMAIL_TO")
    )


def _format_list(value: Any) -> str:
    if isinstance(value, list):
        return ", ".join(str(v) for v in value if v) or "—"
    return str(value or "—")


def build_enquiry_email(record: dict[str, Any], sender: str, recipient: str) -> EmailMessage:
    """Build a multipart plain-text + luxury HTML notification email.

    Security note: PAN and Aadhar are always sent masked only.
    """
    enquiry_no = record.get("enquiry_no", "N/A")
    name = record.get("customer_name", "Unknown")
    mobile = record.get("mobile_no", "")
    email = record.get("email", "") or "—"
    area = record.get("preferred_carpet_area", "") or "—"
    floor = record.get("preferred_floor", "") or "—"
    budget = record.get("budget", "") or "—"
    sources = _format_list(record.get("info_sources"))
    other_src = record.get("info_source_other", "")
    if other_src:
        sources = f"{sources} ({other_src})" if sources != "—" else other_src

    wa_link = f"https://wa.me/91{mobile}" if len(mobile) == 10 else f"https://wa.me/{mobile}"

    rows = [
        ("Enquiry No.", enquiry_no),
        ("Submitted On", f"{record.get('enquiry_date', '')} at {record.get('enquiry_time', '')}"),
        ("Submission Channel", record.get("enquiry_source", "Website")),
        ("Customer Name", name),
        ("Mobile No.", mobile or "—"),
        ("Email ID", email),
        ("Age", record.get("age", "") or "—"),
        ("Occupation", record.get("occupation_text", "") or "—"),
        ("Category", record.get("occupation_type", "") or "—"),
        ("Type of Business", record.get("business_type", "") or "—"),
        ("Company Name", record.get("company_name", "") or "—"),
        ("Firm Name", record.get("firm_name", "") or "—"),
        ("Pincode", record.get("pincode", "") or "—"),
        ("Address", record.get("address", "") or "—"),
        ("PAN (Masked)", record.get("pan_no_masked", "") or "—"),
        ("Aadhar (Masked)", record.get("aadhar_no_masked", "") or "—"),
        ("Source of Information", sources),
        ("Preferred Carpet Area", f"{area} sq.ft." if area.isdigit() else area),
        ("Preferred Floor", floor),
        ("Budget", budget),
        ("Message", record.get("message", "") or "—"),
    ]

    # Include optional Office/Partner details only when filled
    office_pairs = [
        ("Sourcing Manager", record.get("sourcing_manager", "")),
        ("Sales Manager", record.get("sales_manager", "")),
        ("Channel Partner", record.get("channel_partner", "")),
        ("Partner Company", record.get("office_company_name", "")),
        ("Partner Mobile", record.get("office_mobile_no", "")),
        ("Remarks", record.get("office_remarks", "")),
    ]
    rows.extend((k, v) for k, v in office_pairs if v)

    plain_lines = [
        "NEW ENQUIRY RECEIVED — SAVATRI CORP (Balewadi, Pune)",
        "=" * 56,
        *[f"{label}: {val}" for label, val in rows],
        "",
        f"Quick Call: tel:+91{mobile}" if mobile else "",
        f"WhatsApp: {wa_link}" if mobile else "",
        "",
        "Manage this lead in your local Admin Dashboard (/admin/dashboard).",
        "Note: Sensitive IDs (PAN/Aadhar) are masked in email alerts.",
    ]

    table_rows_html = "\n".join(
        f"""
        <tr>
          <td style="padding:9px 14px;border-bottom:1px solid #e6e0d4;font-size:12px;font-weight:700;color:#12261f;width:36%;vertical-align:top;background:#faf8f3;">{html.escape(label)}</td>
          <td style="padding:9px 14px;border-bottom:1px solid #e6e0d4;font-size:13px;color:#1e2623;vertical-align:top;">{html.escape(str(val))}</td>
        </tr>"""
        for label, val in rows
    )

    action_buttons = ""
    if mobile:
        action_buttons = f"""
        <div style="margin:22px 0 6px;">
          <a href="tel:+91{html.escape(mobile)}" style="display:inline-block;padding:10px 18px;background:#12261f;color:#ffffff;text-decoration:none;border-radius:4px;font-size:12px;font-weight:700;margin-right:10px;">Call {html.escape(mobile)}</a>
          <a href="{html.escape(wa_link)}" style="display:inline-block;padding:10px 18px;background:#1c9c5c;color:#ffffff;text-decoration:none;border-radius:4px;font-size:12px;font-weight:700;">WhatsApp Customer</a>
        </div>"""

    html_body = f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f3f0e8;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e2dbce;box-shadow:0 8px 24px rgba(18,38,31,0.08);">
    <div style="background:#12261f;color:#ffffff;padding:22px 26px;border-bottom:3px solid #c49f64;">
      <div style="font-size:10px;letter-spacing:2.4px;text-transform:uppercase;color:#d8b982;font-weight:700;">New Website Enquiry</div>
      <div style="font-family:Georgia,serif;font-size:26px;letter-spacing:2px;margin-top:4px;">SAVATRI CORP</div>
      <div style="font-size:12px;color:rgba(255,255,255,0.78);margin-top:4px;">Reference: <strong style="color:#d8b982;">{html.escape(enquiry_no)}</strong> · Balewadi, Pune</div>
    </div>
    <div style="padding:22px 26px;">
      <p style="margin:0 0 14px;font-size:14px;color:#1e2623;">
        A new enquiry has been submitted by <strong>{html.escape(name)}</strong>. Details are saved in your SQLite database and shown below:
      </p>
      {action_buttons}
      <table style="width:100%;border-collapse:collapse;margin-top:16px;border:1px solid #e6e0d4;">
        {table_rows_html}
      </table>
      <p style="margin:18px 0 0;font-size:11px;color:#66706a;">
        Note: For customer privacy, PAN and Aadhar numbers are masked inside email notifications. Full record is available in your protected Admin Dashboard.
      </p>
    </div>
  </div>
</body>
</html>"""

    msg = EmailMessage()
    msg["Subject"] = f"New Enquiry [{enquiry_no}] — {name} ({area if area != '—' else 'SAVATRI CORP'})"
    msg["From"] = sender
    msg["To"] = recipient
    if email and "@" in email:
        msg["Reply-To"] = email
    msg.set_content("\n".join(line for line in plain_lines if line is not None))
    msg.add_alternative(html_body, subtype="html")
    return msg


def send_email_sync(cfg: dict[str, Any], message: EmailMessage) -> None:
    """Send an EmailMessage synchronously using configured SMTP settings."""
    host = cfg["SMTP_HOST"]
    port = int(cfg.get("SMTP_PORT", 587))
    use_tls = bool(cfg.get("SMTP_USE_TLS", True))
    use_ssl = bool(cfg.get("SMTP_USE_SSL", False)) or port == 465
    username = cfg["SMTP_USERNAME"]
    password = cfg["SMTP_PASSWORD"]

    if use_ssl:
        with smtplib.SMTP_SSL(host, port, timeout=15) as server:
            server.login(username, password)
            server.send_message(message)
    else:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.ehlo()
            if use_tls:
                server.starttls()
                server.ehlo()
            server.login(username, password)
            server.send_message(message)


def send_enquiry_notification_async(app: Flask, record: dict[str, Any]) -> bool:
    """Queue an enquiry notification email on a background thread.

    Returns True if queued, False if SMTP is not configured yet.
    """
    cfg = dict(app.config)
    if not smtp_is_configured(cfg):
        logger.info(
            "Email notification skipped for %s (SMTP not configured in .env).",
            record.get("enquiry_no"),
        )
        return False

    sender = cfg.get("NOTIFY_EMAIL_FROM") or cfg["SMTP_USERNAME"]
    recipient = cfg["NOTIFY_EMAIL_TO"]
    message = build_enquiry_email(record, sender=sender, recipient=recipient)

    def _worker() -> None:
        try:
            send_email_sync(cfg, message)
            logger.info("Sent enquiry notification email for %s to %s", record.get("enquiry_no"), recipient)
        except Exception as exc:
            logger.exception("Failed to send enquiry email for %s: %s", record.get("enquiry_no"), exc)

    thread = threading.Thread(
        target=_worker,
        name=f"notify-{record.get('enquiry_no', 'enq')}",
        daemon=True,
    )
    thread.start()
    return True


if __name__ == "__main__":
    # Quick CLI test: python -m backend.notifications
    from .config import Config

    cfg_dict = {k: getattr(Config, k) for k in dir(Config) if k.isupper()}
    if not smtp_is_configured(cfg_dict):
        print("SMTP is not configured yet. Add SMTP_ENABLED=1, SMTP_USERNAME, and SMTP_PASSWORD (Gmail App Password) to .env.")
        raise SystemExit(1)

    sample = {
        "enquiry_no": "SC-TEST-0001",
        "enquiry_date": "2026-12-30",
        "enquiry_time": "12:00:00",
        "enquiry_source": "SMTP Test Script",
        "customer_name": "Test Notification",
        "mobile_no": "8839424924",
        "email": cfg_dict["NOTIFY_EMAIL_TO"],
        "preferred_carpet_area": "1255",
        "preferred_floor": "Mid Floor",
        "budget": "Indicative Test",
        "info_sources": ["Website"],
        "message": "This is a test notification verifying SAVATRI CORP email alerts.",
    }
    msg = build_enquiry_email(
        sample,
        sender=cfg_dict.get("NOTIFY_EMAIL_FROM") or cfg_dict["SMTP_USERNAME"],
        recipient=cfg_dict["NOTIFY_EMAIL_TO"],
    )
    send_email_sync(cfg_dict, msg)
    print(f"SUCCESS: Test enquiry email sent to {cfg_dict['NOTIFY_EMAIL_TO']}!")
