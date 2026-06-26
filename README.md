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
- PDF generation for invoices and salary slips (data endpoints exist; rendering layer not built)
- Scheduled (cron) Google Sheets sync — only on-demand export is wired up
