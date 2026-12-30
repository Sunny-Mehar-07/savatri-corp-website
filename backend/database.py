"""SQLite database initialization and connection helpers for SAVATRI CORP."""
from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Iterator
from contextlib import contextmanager


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    enquiry_no TEXT NOT NULL UNIQUE,

    -- Customer Details (from official SAVATRI CORP Enquiry Form)
    customer_name TEXT NOT NULL,
    age TEXT DEFAULT '',
    occupation_text TEXT DEFAULT '',
    pan_no TEXT DEFAULT '',
    aadhar_no TEXT DEFAULT '',
    mobile_no TEXT NOT NULL,
    email TEXT DEFAULT '',
    pincode TEXT DEFAULT '',
    address TEXT DEFAULT '',

    -- Professional Details
    occupation_type TEXT DEFAULT '',        -- Business / Service / Retired
    business_type TEXT DEFAULT '',
    company_name TEXT DEFAULT '',
    firm_name TEXT DEFAULT '',

    -- Source of Information
    info_sources TEXT DEFAULT '',           -- JSON array e.g. ["Website","Google"]
    info_source_other TEXT DEFAULT '',

    -- Residential Space Details
    preferred_carpet_area TEXT DEFAULT '',  -- e.g. 865 / 1255 / custom
    preferred_floor TEXT DEFAULT '',
    budget TEXT DEFAULT '',

    -- For Office Use Only (sales executive / admin managed)
    sourcing_manager TEXT DEFAULT '',
    sales_manager TEXT DEFAULT '',
    channel_partner TEXT DEFAULT '',
    office_company_name TEXT DEFAULT '',
    office_mobile_no TEXT DEFAULT '',
    office_remarks TEXT DEFAULT '',

    -- Metadata & workflow
    message TEXT DEFAULT '',
    form_date TEXT NOT NULL,                -- YYYY-MM-DD
    enquiry_date TEXT NOT NULL,             -- YYYY-MM-DD (server UTC/local date)
    enquiry_time TEXT NOT NULL,             -- HH:MM:SS
    enquiry_source TEXT NOT NULL DEFAULT 'Popup Modal',
    status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Site Visit', 'Negotiation', 'Closed', 'Archived')),
    ip_address TEXT DEFAULT '',
    submission_fingerprint TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);
CREATE INDEX IF NOT EXISTS idx_enquiries_created ON enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_mobile ON enquiries(mobile_no);
CREATE INDEX IF NOT EXISTS idx_enquiries_fingerprint ON enquiries(submission_fingerprint);
"""


def ensure_db_dir(db_path: Path) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)


def get_connection(db_path: Path) -> sqlite3.Connection:
    ensure_db_dir(db_path)
    conn = sqlite3.connect(str(db_path), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


@contextmanager
def db_session(db_path: Path) -> Iterator[sqlite3.Connection]:
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path) -> None:
    with db_session(db_path) as conn:
        conn.executescript(SCHEMA_SQL)
