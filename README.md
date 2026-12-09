# RentEase — Rental Property Management System

> **“Manage Properties. Track Rent. Simplify Living.”**

RentEase is a full-stack DBMS engineering project built with **React (Vite + Tailwind CSS)**, **Python Flask**, and **MySQL 8.0+**. Every dashboard KPI, chart, CRUD operation, report, and SQL Lab execution queries a live relational MySQL database (`rental_management`) using raw parameterized SQL.

---

## Project Folder Structure

```text
RentEase/
├── frontend/                  # React.js + Vite + Tailwind CSS + Recharts + Lucide
│   ├── src/
│   │   ├── components/        # Reusable UI (Logo, StatusBadge, ConfirmDialog, Pagination, etc.)
│   │   ├── context/           # AuthContext, ThemeContext (Light/Dark), ToastContext
│   │   ├── layouts/           # Collapsible Deep Navy Sidebar DashboardLayout
│   │   ├── pages/             # Landing, Login, Landlord Dashboard, CRUD, Reports, SQL Lab, Tenant Portal
│   │   ├── services/          # Axios instance with JWT interceptor
│   │   └── utils/             # ₹ INR formatter, DD/MM/YYYY date formatter, CSV & Receipt helpers
│   ├── package.json
│   └── .env.example
├── backend/                   # Python Flask REST API
│   ├── app.py
│   ├── config/db.py           # MySQL connection pooling & JSON serialization
│   ├── middleware/            # JWT & role-based authorization decorators
│   ├── routes/                # Modular blueprints (auth, properties, units, tenants, payments, reports, sql_lab, settings)
│   ├── utils/billing.py       # Configurable due date & monthly rent generation helpers
│   ├── requirements.txt
│   └── .env.example
├── database/
│   ├── schema.sql             # 4 core tables + optional app_users & app_settings
│   ├── views.sql              # vw_vacant_units view
│   ├── seed.sql               # 9 properties, 46 units, 28 tenants, 134 rent payments
│   └── queries.sql            # All 10 mandatory SQL queries + Bonus RANK() query
├── documentation/
│   ├── ER_Diagram.md
│   ├── Database_Design.md
│   └── API_Documentation.md
├── .gitignore
└── README.md
```

---

## Step-by-Step Installation & Local Execution (macOS / Windows / Linux)

### Prerequisites
- **MySQL 8.0+** (or MySQL Community Server 8.x / 9.x)
- **Python 3.10+**
- **Node.js 18+** & **npm**

### 1. Database Setup
Run the schema, view, and seed scripts in MySQL:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/views.sql
mysql -u root -p < database/seed.sql
```
*(On macOS with `/usr/local/mysql/bin/mysql`, prepend `/usr/local/mysql/bin/` if `mysql` is not on your PATH.)*

### 2. Backend Setup (Flask)
```bash
cd backend
python3 -m venv venv

# Activate virtual environment:
# macOS / Linux:
source venv/bin/activate
# Windows (PowerShell):
# .\venv\Scripts\Activate.ps1

pip install -r requirements.txt
cp .env.example .env
# Edit backend/.env with your MySQL DB_PASSWORD and a strong JWT_SECRET

python app.py
```
The Flask API server runs on `http://localhost:5001`.

### 3. Frontend Setup (React + Vite)
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Demo Login Credentials

| Role | Email / Username | Password |
|---|---|---|
| **Landlord (Admin)** | `landlord@rentease.in` (`landlord`) | `Landlord@123` |
| **Tenant (Arjun Mehta)** | `arjun@rentease.in` (`arjun.mehta`) | `Tenant@123` |
| **Tenant (Priya Nair)** | `priya@rentease.in` (`priya.nair`) | `Tenant@123` |
| **Tenant (Rohan Kulkarni)** | `rohan@rentease.in` (`rohan.kulkarni`) | `Tenant@123` |

---

## Verification & Test Cases (All 16 Scenarios)

| # | Scenario | Expected Result |
|---|---|---|
| 1 | Create property (`POST /api/properties`) | Returns `201 Created` and persists in `Property` table |
| 2 | Create rental unit with valid rent (`POST /api/units`) | Returns `201 Created` and links to `Property` |
| 3 | Reject negative/zero rent (`monthly_rent <= 0`) | Returns `400 Bad Request` (`CHECK` constraint & backend validation) |
| 4 | Register tenant (`POST /api/tenants`) | Returns `201 Created`, inserts `Tenant`, updates `Unit.status = 'Occupied'` |
| 5 | Reject duplicate tenant phone number | Returns `409 Conflict` (`uq_tenant_phone`) |
| 6 | Reject assignment to Occupied/Maintenance unit | Returns `409 Conflict` before insert |
| 7 | Automatic unit status update on registration/move-out | Unit toggles `Vacant` ↔ `Occupied` atomically in transaction |
| 8 | Record monthly rent payment (`POST /api/payments`) | Returns `201 Created` in `RentPayment` |
| 9 | Reject duplicate `(tenant_id, pay_month)` payment | Returns `409 Conflict` (`uq_tenant_pay_month`) |
| 10 | Pending & late report (`GET /api/reports/overdue`) | Generates missing current-month bills first, returns `Pending`/`Late` rows |
| 11 | Tenant move-out (`PUT /api/tenants/:id/move-out`) | Sets `Tenant.unit_id = NULL`, `Unit.status = 'Vacant'`, keeps payment history |
| 12 | Vacancy view (`GET /api/units/vacant` & `/api/reports/vacancy`) | Queries `vw_vacant_units` directly |
| 13 | Monthly income calculation (`GET /api/reports/monthly-income`) | Sums `Paid` payments per property for selected month |
| 14 | Property ranking (`GET /api/reports/property-ranking`) | Uses `RANK() OVER (...)` including ₹0 income properties |
| 15 | Unauthorized access prevention | Unauthenticated requests return `401`; tenant accessing landlord APIs or other tenants returns `403` |
| 16 | Execution of all mandatory SQL queries (`SQL Lab`) | All 10 queries + Bonus `RANK()` execute against live MySQL with accurate counts |

---

## Deployment Notes
1. Build the frontend bundle: `cd frontend && npm run build` (outputs to `frontend/dist/`).
2. Host `frontend/dist/` on Vercel, Netlify, or Nginx, setting `VITE_API_BASE_URL` to your backend HTTPS URL.
3. Run the Flask backend behind Gunicorn (`gunicorn -w 4 -b 0.0.0.0:5001 app:app`) on Render, Railway, or a Linux VM connected to managed MySQL 8.0+, with production `.env` variables (`FLASK_ENV=production`, strong `JWT_SECRET`, and `CORS_ORIGINS` set to your frontend origin).
