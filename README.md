# Trishul Security ERP

A complete web-based ERP for a multi-entity security guard services company in India — managing client contracts, guard deployment, attendance, payroll, billing, collections, and MIS dashboards across 7 operating companies (~400 guards, ~60 clients).

## Stack

| Layer | Technology |
|---|---|
| Frontend | NextJS 15 (App Router), TypeScript, Tailwind CSS, ShadCN UI |
| Backend | FastAPI, Python 3.12 |
| Database | Supabase PostgreSQL |
| Auth | Supabase Auth (JWT) |
| File Storage | Supabase Storage |
| Reporting | Google Sheets API |
| Frontend hosting | Vercel |
| Backend hosting | Railway / Render |

## Repository structure

```
trishul-erp/
├── backend/                 FastAPI application
│   ├── app/
│   │   ├── api/v1/endpoints/   One router per module (14 modules)
│   │   ├── core/                Config, Supabase client, auth/RBAC
│   │   ├── schemas/             Pydantic request/response models
│   │   └── main.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/                 NextJS 15 application
│   ├── src/
│   │   ├── app/(app)/            Authenticated routes (sidebar layout)
│   │   ├── app/login/            Auth page
│   │   ├── components/ui/        ShadCN-style primitives
│   │   ├── components/modules/   Domain components (tables, forms, badges)
│   │   ├── components/layout/    Sidebar, topbar, page header
│   │   ├── hooks/                 useAuth, useCompanyFilter, useDebounce
│   │   ├── lib/                   API client, Supabase clients, utils
│   │   └── types/                 Shared TypeScript interfaces
│   └── .env.example
├── database/
│   ├── 01_schema.sql          Full schema: tables, enums, indexes, RLS, triggers
│   └── 02_seed.sql            Seeds the 7 operating companies
└── docs/
```

## The 7 operating entities

| Company | GST Registered |
|---|---|
| Amit Singh | Yes |
| Prashant Singh | Yes |
| Deeksha | No |
| Lokesh | No |
| DK Dubey | No |
| Vikrant | No |
| Nisha | No |

Every client, invoice, payroll run, and expense is scoped to one of these companies. Dashboards support both **company-wise** and **consolidated group** views.

## User roles (RBAC)

1. **Super Admin** / **Owner** — full access across all companies
2. **HR Executive** — guard records, documents, advances, uniforms
3. **Accounts Executive** — invoices, payments, payroll, expenses
4. **Operations Manager** — clients, sites, deployments, attendance
5. **Site Supervisor** — attendance marking for assigned sites
6. **Client Portal User** — read-only view of own invoices/sites (future scope)
7. **Guard Portal User** — own attendance/salary slip view (future scope)

Role checks are enforced both at the API layer (`require_admin`, `require_hr`, `require_accounts`, `require_operations` dependencies in `app/core/auth.py`) and via Postgres Row Level Security policies.

## Modules implemented

| # | Module | Key automation |
|---|---|---|
| 1 | Company Management | — |
| 2 | Client Management | Auto client code generation |
| 3 | Site Management | Vacancy = required − deployed |
| 4 | Guard Management | Auto employee code, Supabase Storage document uploads |
| 5 | Guard Deployment | Auto-closes prior active deployment on redeployment |
| 6 | Attendance | Daily entry, bulk Excel upload, site-day roll-up |
| 7 | Advances / Kharchi | Auto monthly recovery split, balance tracking |
| 8 | Uniform Management | Deduction auto-spread over N months |
| 9 | Payroll | Pulls attendance + advances + uniform deductions → gross/net salary, PF & ESIC estimate |
| 10 | Invoicing | Auto invoice numbering, GST calculated only for GST-registered companies |
| 11 | Collections | Payment recording auto-updates invoice status; aging buckets (0-30/31-60/61-90/90+) |
| 12 | Expenses | Categorized, company-scoped |
| 13 | Dashboard | Financial + operational KPIs, 6-month revenue trend, aging chart |
| 14 | Google Sheets Export | Attendance, payroll, billing, collections, expenses |

## Local setup

### 1. Database

1. Create a Supabase project.
2. Run `database/01_schema.sql` in the Supabase SQL editor, then `database/02_seed.sql`.
3. Create a Storage bucket named `documents` (used for guard documents — Aadhaar, PAN, photo, police verification, bank passbook).
4. Create your first admin user via Supabase Auth, then insert a matching row into `user_profiles` with `role = 'super_admin'`.

### 2. Backend

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in Supabase URL/keys, JWT secret
uvicorn app.main:app --reload --port 8000
#uvicorn app.main:app --reload --port 9000
```

API docs available at `http://localhost:8000/docs`.

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # fill in Supabase URL/anon key, API URL
npm run dev
```

App available at `http://localhost:3000`.

## Deployment

### Frontend → Vercel
- Import the `frontend/` directory as the project root.
- Set env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` (your deployed backend URL).
- Build command: `next build` (default). Output: `.next`.

### Backend → Railway or Render
- Root directory: `backend/`.
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- Set all variables from `.env.example`, using the **service role key** (not anon) for `SUPABASE_SERVICE_KEY`.
- Add your Vercel domain to `ALLOWED_ORIGINS` in `app/core/config.py`.

### Google Sheets integration
1. Create a Google Cloud service account, enable the Sheets API, download the JSON key.
2. Share your target spreadsheet with the service account's email (as Editor).
3. Set `GOOGLE_SERVICE_ACCOUNT_JSON` (the full JSON, minified to one line) and `GOOGLE_SHEETS_SPREADSHEET_ID` on the backend.
4. Use the `/api/v1/exports/*` endpoints to push data on demand; wire these to a cron job (e.g. Railway cron or GitHub Actions) for scheduled sync.

## Notes on the payroll engine

`POST /api/v1/payroll/generate?payroll_month=YYYY-MM&company_id=...` computes, per guard with attendance that month:

- Proportional basic/HRA/allowance based on days worked out of days in month
- Overtime pay at 2× the derived hourly rate
- Advance recovery (capped at outstanding balance)
- Uniform deduction (capped at outstanding balance)
- PF estimate (12% of earned basic)
- ESIC estimate (0.75% of gross, only if gross ≤ ₹21,000)

These statutory rates are estimates for MIS purposes — verify against current EPFO/ESIC rules before using payroll output for actual compliance filing.

## What's not yet built

- Guard/site/client detail pages (list + create flows are complete; `/guards/[id]` etc. are linked but not yet implemented)
- Client Portal and Guard Portal UIs (API supports the roles; UI is admin-side only so far)
- Salary slip PDF generation (invoice PDF is now built — see below; salary slip rendering layer not built)
- Scheduled (cron) Google Sheets sync — only on-demand export is wired up

## Invoice module — setup & verification steps

The invoice module was upgraded to support multi-line-item, editable, downloadable
invoices that match the `dump/Bhoomi Hills May-26.pdf` layout. Follow these steps
in order to apply the change and verify it end-to-end.

### Step 1 — Run the database migration (once)

Open your Supabase project → **SQL Editor** → paste the full contents of
`database/03_invoice_line_items.sql` → **Run**.

This creates the `invoice_line_items` table and adds `remarks`, `consignee_name`,
`consignee_address` columns to `invoices`. It is safe to re-run (uses `IF NOT EXISTS`).

Confirm it worked: in **Table Editor** you should now see an `invoice_line_items`
table, and the `invoices` table should have the three new columns.

### Step 2 — Restart the backend

```bash
cd backend
source .venv/bin/activate        # Windows: .venv\Scripts\activate
uvicorn app.main:app --reload --port 8000
```

Open `http://localhost:8000/docs` and confirm these Invoice endpoints exist:
- `POST /api/v1/invoices/` now takes a **JSON body** with a `line_items` array
- `GET /api/v1/invoices/{invoice_id}`
- `PUT /api/v1/invoices/{invoice_id}` (full edit)
- `GET /api/v1/invoices/prefill`

### Step 3 — Restart the frontend

```bash
cd frontend
npm run dev
```

Open `http://localhost:3000/invoices`.

### Step 4 — Create a test invoice (Bhoomi Hills example)

1. Click **Generate Invoice**.
2. Pick a **Client** and a **Non-GST company** (e.g. "Deeksha").
3. Add three line items:
   - `Security Guard` — Unit **G**, Qty **9**, Rate **14000**
   - `Security Supervisor` — Unit **G**, Qty **2**, Rate **16000**
   - `Guard Services` — Unit **D**, Qty **-3**, Rate **451.67**  *(negative = deduction)*
4. Confirm the live **Total = ₹1,56,645.00**.
5. (Optional) Fill **Remarks**: `BEING SECURITY SERVICES FOR THE MONTH OF MAY 26`.
6. Click **Generate Invoice**.

### Step 5 — View, download & toggle status

1. Click the invoice number (or **View**) to open the detail page.
2. Verify the Tally-style layout: biller header (PAN/bank pulled from the company
   record), buyer/consignee, line-items table with `(-)` on the negative row, and
   **Amount in words** = `INR One Lakh Fifty Six Thousand Six Hundred Forty Five Only`.
3. Click **Download PDF** → the browser print dialog opens showing only the invoice
   (no sidebar/buttons) → choose **Save as PDF**.
4. Click **Mark Paid** → status badge turns to *Paid*. Click **Mark Unpaid** to revert.
   Reload the page to confirm the status persists.
5. Click **Edit** → change a quantity or add a line → **Save Changes** → totals and the
   detail page update. (Invoices are editable at any time.)

### Step 6 — (Optional) Prefill from deployments

For a client that has active guard deployments, click **Prefill from active
deployments** in the Generate/Edit dialog. It fills the guard **quantity**
automatically; enter the **rate** manually (no client billing rate is stored yet).

### Step 7 — (Optional) GST company check

Repeat Step 4 with a **GST** company — a **GST (18%)** line appears in the totals
and is added to the grand total, and the GST row shows on the printed invoice.

> Note: the bank details, PAN, address and email printed on the invoice come from the
> selected **billing company's** record (Companies module). Make sure that company's
> bank/PAN fields are filled in for them to appear on the PDF.

## Guards & Monthly Attendance — setup & verification steps

Adds an optional **current address** to guards, makes guards **editable & deletable**,
and switches attendance from daily entry to a **monthly summary per guard** (total
working days, present days, absent days, OT hours, remark). Payroll now pro-rates
salary as `basic ÷ total working days × present days`.

### Step 1 — Run the database migration (once)

Supabase → **SQL Editor** → paste the full contents of
`database/04_guards_monthly_attendance.sql` → **Run**. It is idempotent (safe to re-run).

Confirm: the `guards` table now has a `current_address` column, and a new
`monthly_attendance` table exists. Existing daily `attendance` rows are left untouched
as history.

### Step 2 — Restart backend & frontend

```bash
# backend
cd backend && source .venv/bin/activate   # Windows: .venv\Scripts\activate
uvicorn app.main:app --reload --port 8000

# frontend (separate terminal)
cd frontend && npm run dev
```

In `http://localhost:8000/docs` confirm the new endpoints exist:
`GET/POST /attendance/monthly`, `PUT/DELETE /attendance/monthly/{id}`.

### Step 3 — Guards: add / edit / delete

1. **Guards → Add Guard**: fill the form including the new **Current Address** (optional)
   and **Permanent Address** fields → Save.
2. Click a guard's **name** or **Edit** → change salary / current address → **Save Changes**
   → the row updates.
3. Click **Delete** on a row → confirm → the guard disappears from the list (soft-deleted;
   the record is retained in the database with `deleted_at` set).

### Step 4 — Attendance: monthly grid

1. Open **Attendance**. Pick the **Month** and set **Total Working Days** (default 26).
2. The grid lists every active guard. Enter **Present Days** for a guard — **Absent Days**
   auto-fills as `working − present` (you can still override it). Add **OT Hours** and a
   **Remark** as needed.
3. Click **Save All**. Reload / re-pick the month → your values are pre-filled (records
   are upserted, so re-saving updates them).

### Step 5 — Payroll uses the monthly figures

Run `POST /api/v1/payroll/generate?payroll_month=<same month>&company_id=...` (via the
Payroll page or `/docs`). Each entry should show `days_present` = the present days you
entered, and gross ≈ `basic ÷ working days × present days` (+ OT). Guards with no monthly
record for that month are skipped.
