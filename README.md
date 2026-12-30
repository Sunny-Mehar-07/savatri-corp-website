# SAVATRI CORP — Luxury 3D Real Estate Web Platform

Full-stack real estate web application for **SAVATRI CORP** (Balewadi, Pune, Maharashtra), built with:

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Three.js (procedural twin-wing 3D building visualization), GSAP + ScrollTrigger, Leaflet interactive map
- **Official Enquiry Form:** Automatic 5-second popup modal mirroring every section & field of the supplied SAVATRI CORP Enquiry Form (Customer Details, Professional Details, Source of Information, Residential Space Details, and collapsible Office Use Only fields)
- **Backend:** Python Flask 3 + SQLite (WAL mode) + REST API + input validation/sanitization + duplicate-submission protection + CSRF-protected admin sessions + scrypt password hashing
- **Admin Console:** Dedicated login & enquiry management dashboard with KPIs, search, filters, full detail view & editing of Office Use Only fields, status workflow, delete, and CSV export (with formula-injection protection & PAN/Aadhar masking)

---

## Project Structure

```text
KIMAYA ONE PROJECT/
├── frontend/
│   ├── index.html
│   ├── css/styles.css
│   ├── js/
│   │   ├── three-scene.js       # Procedural 3D twin-wing architecture + controls
│   │   ├── animations.js        # GSAP + ScrollTrigger choreography + 3D tilt cards
│   │   ├── enquiry-modal.js     # 5s auto-popup + full Enquiry Form + API submit
│   │   └── app.js               # Nav, pricing tabs, EMI calculator, lightbox, map
│   └── assets/                  # Architectural renders & illustrative floor plan SVGs
├── backend/
│   ├── __init__.py
│   ├── app.py                   # Flask app factory, routing, security headers
│   ├── config.py                # Environment variable configuration
│   ├── database.py              # SQLite schema & connection helpers
│   ├── models.py                # Validation, sanitization, CRUD, stats, CSV export
│   ├── auth.py                  # scrypt password check, CSRF, rate limiter, decorators
│   ├── routes.py                # REST API endpoints
│   └── setup_admin.py           # Interactive script to create secure .env
├── admin/
│   ├── login.html
│   ├── dashboard.html
│   ├── css/admin.css
│   └── js/
│       ├── login.js
│       └── dashboard.js
├── database/
│   └── enquiries.db             # Auto-created on startup (never exposed publicly)
├── run.py                       # Single-command server launcher
├── requirements.txt
├── .env.example
└── .gitignore
```

---

## Windows Installation & Running Locally

### 1. Open PowerShell in the project folder

```powershell
cd "d:\KIMAYA ONE PROJECT"
```

### 2. Create & activate the virtual environment (already created if running here)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### 3. Install dependencies

```powershell
pip install -r requirements.txt
```

### 4. Configure secure admin credentials (`.env`)

Run the interactive setup script — it generates a cryptographically random `SECRET_KEY` and hashes your chosen admin password using `scrypt` (no hardcoded passwords anywhere in source code):

```powershell
python backend\setup_admin.py
```

Alternatively, copy `.env.example` to `.env` and populate `SECRET_KEY`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD_HASH`.

### 5. Start the website & backend server

```powershell
python run.py
```

Then open:
- **Public Website:** `http://127.0.0.1:5000/`
- **Admin Login:** `http://127.0.0.1:5000/admin/login`
- **Admin Dashboard:** `http://127.0.0.1:5000/admin/dashboard`

---

## Automatic Email Notifications (`sunnymehar457@gmail.com`)

Every new enquiry submitted via the website automatically saves to SQLite **and** can send a formatted email alert (with clickable **Call** and **WhatsApp** buttons and masked PAN/Aadhar for privacy) in a background thread so form submissions stay instant.

1. Open your Google Account → **Security** → turn on **2-Step Verification**.
2. Go to **App Passwords** (search "App passwords" in Google Account settings), create a password named `SAVATRI CORP`, and copy the 16-character code.
3. Run `python backend\setup_admin.py` and answer `y` to enable email alerts, **or** add these lines to `.env`:
   ```env
   SMTP_ENABLED=1
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USE_TLS=1
   SMTP_USE_SSL=0
   SMTP_USERNAME=sunnymehar457@gmail.com
   SMTP_PASSWORD=your16charapppassword
   NOTIFY_EMAIL_TO=sunnymehar457@gmail.com
   ```
4. Test the email configuration directly:
   ```powershell
   python -m backend.notifications
   ```
5. Restart `python run.py` so the server picks up `.env`.

---

## REST API Endpoints

| Method | Endpoint | Auth | Purpose |
| ------ | -------- | ---- | ------- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/enquiries` | Public | Submit validated enquiry form |
| `POST` | `/api/auth/login` | Public | Admin session login (rate-limited) |
| `POST` | `/api/auth/logout` | Admin + CSRF | Log out & clear session |
| `GET` | `/api/auth/me` | Admin | Session status & CSRF token |
| `GET` | `/api/stats` | Admin | Dashboard KPI counts & breakdowns |
| `GET` | `/api/enquiries` | Admin | List/search/filter/paginate enquiries |
| `GET` | `/api/enquiries/<id>` | Admin | Full enquiry detail record |
| `PUT` | `/api/enquiries/<id>` | Admin + CSRF | Update status & Office Use Only fields |
| `DELETE` | `/api/enquiries/<id>` | Admin + CSRF | Permanently delete enquiry |
| `GET` | `/api/enquiries/export` | Admin | Export filtered enquiries as CSV |

---

## Security & Notes

- Database files (`/database/*`), backend source (`/backend/*`), and `.env` are explicitly blocked from HTTP serving.
- Sensitive identifiers (PAN & Aadhar) are **optional** on the public online form, masked in admin list tables, and masked in CSV exports.
- CSV export prefixes potential formula characters (`=`, `+`, `-`, `@`) to prevent spreadsheet formula injection.
- Admin login uses constant-time username comparison, `scrypt` password hashing, `HttpOnly` + `SameSite=Lax` cookies, CSRF tokens on mutating endpoints, and IP-based failed login rate limiting.
- Note on spelling: the supplied website HTML and prompt use **SAVATRI CORP**, while the scanned print enquiry form header spells it *SAVITRI CORP*. The app consistently displays **SAVATRI CORP** across the site.
- All 3D views, architectural photography, and SVG floor plan plates are **illustrative architectural visualizations** clearly labeled on-screen. Replace files in `frontend/assets/` with official project photography / final approved PDF drawings when ready.
- Verify all specifications, approvals, RERA details, prices, and taxes directly with the authorised developer.
