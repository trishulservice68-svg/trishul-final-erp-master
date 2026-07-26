from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional
import json
import gspread
from google.oauth2.service_account import Credentials
from fastapi.responses import StreamingResponse
import io
import openpyxl

from app.core.auth import get_current_user, require_accounts, CurrentUser
from app.core.database import get_supabase
from app.core.config import settings

router = APIRouter()

SCOPES = ["https://www.googleapis.com/auth/spreadsheets", "https://www.googleapis.com/auth/drive.file"]


def get_gspread_client():
    if not settings.GOOGLE_SERVICE_ACCOUNT_JSON:
        raise HTTPException(status_code=500, detail="Google Sheets integration not configured")
    creds_dict = json.loads(settings.GOOGLE_SERVICE_ACCOUNT_JSON)
    creds = Credentials.from_service_account_info(creds_dict, scopes=SCOPES)
    return gspread.authorize(creds)


def write_to_sheet(sheet_name: str, headers: list, rows: list):
    client = get_gspread_client()
    spreadsheet = client.open_by_key(settings.GOOGLE_SHEETS_SPREADSHEET_ID)

    try:
        worksheet = spreadsheet.worksheet(sheet_name)
        worksheet.clear()
    except gspread.WorksheetNotFound:
        worksheet = spreadsheet.add_worksheet(title=sheet_name, rows=max(len(rows) + 10, 100), cols=max(len(headers) + 2, 20))

    worksheet.append_row(headers)
    if rows:
        worksheet.append_rows(rows, value_input_option="USER_ENTERED")

    return worksheet.url


@router.post("/attendance")
async def export_attendance(
    date_from: str,
    date_to: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    result = supabase.table("attendance").select(
        "date, status, ot_hours, shift, guards(employee_code, full_name), sites(name)"
    ).gte("date", date_from).lte("date", date_to).order("date").execute()

    headers = ["Date", "Employee Code", "Guard Name", "Site", "Shift", "Status", "OT Hours"]
    rows = [
        [
            r["date"],
            r["guards"]["employee_code"] if r.get("guards") else "",
            r["guards"]["full_name"] if r.get("guards") else "",
            r["sites"]["name"] if r.get("sites") else "",
            r["shift"],
            r["status"],
            r.get("ot_hours", 0),
        ]
        for r in result.data
    ]

    url = write_to_sheet("Attendance Export", headers, rows)
    return {"message": f"{len(rows)} records exported", "sheet_url": url}


@router.post("/payroll")
async def export_payroll(
    payroll_run_id: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    result = supabase.table("payroll_entries").select(
        "*, guards(employee_code, full_name, bank_name, account_number, ifsc_code)"
    ).eq("payroll_run_id", payroll_run_id).execute()

    headers = ["Employee Code", "Name", "Days Present", "Gross Salary", "Advance Deduction",
               "Uniform Deduction", "PF", "ESIC", "Total Deductions", "Net Salary",
               "Bank Name", "Account Number", "IFSC"]
    rows = [
        [
            r["guards"]["employee_code"] if r.get("guards") else "",
            r["guards"]["full_name"] if r.get("guards") else "",
            r.get("days_present", 0),
            r.get("gross_salary", 0),
            r.get("advance_deduction", 0),
            r.get("uniform_deduction", 0),
            r.get("pf_deduction", 0),
            r.get("esic_deduction", 0),
            r.get("total_deductions", 0),
            r.get("net_salary", 0),
            r["guards"]["bank_name"] if r.get("guards") else "",
            r["guards"]["account_number"] if r.get("guards") else "",
            r["guards"]["ifsc_code"] if r.get("guards") else "",
        ]
        for r in result.data
    ]

    url = write_to_sheet("Payroll Export", headers, rows)
    return {"message": f"{len(rows)} records exported", "sheet_url": url}


@router.post("/billing")
async def export_billing(
    billing_month: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    result = supabase.table("invoices").select(
        "invoice_number, billing_month, num_guards, rate_per_guard, total_amount, status, clients(name), companies(name)"
    ).eq("billing_month", f"{billing_month}-01").is_("deleted_at", "null").execute()

    headers = ["Invoice Number", "Client", "Company", "Guards", "Rate/Guard", "Total Amount", "Status"]
    rows = [
        [
            r["invoice_number"],
            r["clients"]["name"] if r.get("clients") else "",
            r["companies"]["name"] if r.get("companies") else "",
            r["num_guards"],
            r["rate_per_guard"],
            r["total_amount"],
            r["status"],
        ]
        for r in result.data
    ]

    url = write_to_sheet("Billing Export", headers, rows)
    return {"message": f"{len(rows)} records exported", "sheet_url": url}


@router.post("/collections")
async def export_collections(
    date_from: str,
    date_to: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    result = supabase.table("payments").select(
        "payment_date, amount, payment_mode, reference_number, invoices(invoice_number, clients(name))"
    ).gte("payment_date", date_from).lte("payment_date", date_to).is_("deleted_at", "null").execute()

    headers = ["Payment Date", "Invoice Number", "Client", "Amount", "Mode", "Reference"]
    rows = [
        [
            r["payment_date"],
            r["invoices"]["invoice_number"] if r.get("invoices") else "",
            r["invoices"]["clients"]["name"] if r.get("invoices", {}) and r["invoices"].get("clients") else "",
            r["amount"],
            r["payment_mode"],
            r.get("reference_number", ""),
        ]
        for r in result.data
    ]

    url = write_to_sheet("Collections Export", headers, rows)
    return {"message": f"{len(rows)} records exported", "sheet_url": url}


@router.post("/expenses")
async def export_expenses(
    date_from: str,
    date_to: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    result = supabase.table("expenses").select(
        "date, category, amount, description, vendor_name, companies(name)"
    ).gte("date", date_from).lte("date", date_to).is_("deleted_at", "null").execute()

    headers = ["Date", "Company", "Category", "Amount", "Vendor", "Description"]
    rows = [
        [
            r["date"],
            r["companies"]["name"] if r.get("companies") else "",
            r["category"],
            r["amount"],
            r.get("vendor_name", ""),
            r.get("description", ""),
        ]
        for r in result.data
    ]

    url = write_to_sheet("Expenses Export", headers, rows)
    return {"message": f"{len(rows)} records exported", "sheet_url": url}


# ── Excel Download Endpoints ────────────────────────────────

def _excel_response(rows: list[list], headers: list[str], filename: str):
    """Create an Excel StreamingResponse from rows + headers."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Sheet1"
    ws.append(headers)
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}.xlsx"'},
    )


@router.get("/download/companies")
async def download_companies_excel(
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("companies").select(
        "name, company_type, gst_number, pan_number, bank_name, account_number, ifsc_code, address, city, state, pincode, phone, email, status"
    ).is_("deleted_at", "null").order("name").execute()

    headers = ["Name", "Type", "GST", "PAN", "Bank", "Account No", "IFSC",
               "Address", "City", "State", "Pincode", "Phone", "Email", "Status"]
    rows = [[r.get(h.lower().replace(" ", "_"), "") for h in headers] for r in result.data]  # Approximate mapping
    rows = []
    for r in result.data:
        rows.append([
            r.get("name", ""), r.get("company_type", ""), r.get("gst_number", ""),
            r.get("pan_number", ""), r.get("bank_name", ""), r.get("account_number", ""),
            r.get("ifsc_code", ""), r.get("address", ""), r.get("city", ""),
            r.get("state", ""), r.get("pincode", ""), r.get("phone", ""),
            r.get("email", ""), r.get("status", ""),
        ])
    return _excel_response(rows, headers, "companies")


@router.get("/download/clients")
async def download_clients_excel(
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("clients").select(
        "client_code, name, contact_person, mobile, email, gst_number, billing_address, billing_city, billing_state, billing_pincode, billing_cycle, status"
    ).is_("deleted_at", "null").order("name").execute()

    headers = ["Client Code", "Name", "Contact Person", "Mobile", "Email", "GST",
               "Address", "City", "State", "Pincode", "Billing Cycle", "Status"]
    rows = []
    for r in result.data:
        rows.append([
            r.get("client_code", ""), r.get("name", ""), r.get("contact_person", ""),
            r.get("mobile", ""), r.get("email", ""), r.get("gst_number", ""),
            r.get("billing_address", ""), r.get("billing_city", ""), r.get("billing_state", ""),
            r.get("billing_pincode", ""), r.get("billing_cycle", ""), r.get("status", ""),
        ])
    return _excel_response(rows, headers, "clients")


@router.get("/download/guards")
async def download_guards_excel(
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("guards").select(
        "employee_code, full_name, mobile, aadhaar_number, pan_number, joining_date, basic_salary, hra, allowance, bank_name, account_number, ifsc_code, uan_number, esic_number, address, status"
    ).is_("deleted_at", "null").order("full_name").execute()

    headers = ["Employee Code", "Name", "Mobile", "Aadhaar", "PAN", "Joining Date",
               "Basic Salary", "HRA", "Allowance", "Bank", "Account No", "IFSC",
               "UAN", "ESIC", "Address", "Status"]
    rows = []
    for r in result.data:
        rows.append([
            r.get("employee_code", ""), r.get("full_name", ""), r.get("mobile", ""),
            r.get("aadhaar_number", ""), r.get("pan_number", ""), r.get("joining_date", ""),
            r.get("basic_salary", 0), r.get("hra", 0), r.get("allowance", 0),
            r.get("bank_name", ""), r.get("account_number", ""), r.get("ifsc_code", ""),
            r.get("uan_number", ""), r.get("esic_number", ""), r.get("address", ""),
            r.get("status", ""),
        ])
    return _excel_response(rows, headers, "guards")


@router.get("/download/attendance")
async def download_attendance_excel(
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("monthly_attendance").select(
        "month, total_working_days, present_days, absent_days, ot_hours, guards(full_name, employee_code)"
    ).order("month", desc=True).execute()

    headers = ["Month", "Employee Code", "Guard Name", "Working Days", "Present", "Absent", "OT Hours"]
    rows = []
    for r in result.data:
        rows.append([
            r.get("month", ""),
            r["guards"]["employee_code"] if r.get("guards") else "",
            r["guards"]["full_name"] if r.get("guards") else "",
            r.get("total_working_days", 0), r.get("present_days", 0),
            r.get("absent_days", 0), r.get("ot_hours", 0),
        ])
    return _excel_response(rows, headers, "attendance")


@router.get("/download/advances")
async def download_advances_excel(
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("advances").select(
        "date, amount, reason, recovery_method, recovery_installments, recovery_per_month, total_recovered, balance_outstanding, is_fully_recovered, guards(full_name, employee_code)"
    ).is_("deleted_at", "null").order("date", desc=True).execute()

    headers = ["Date", "Employee Code", "Guard Name", "Amount", "Reason",
               "Method", "Installments", "Per Month", "Recovered", "Balance", "Fully Recovered"]
    rows = []
    for r in result.data:
        rows.append([
            r.get("date", ""),
            r["guards"]["employee_code"] if r.get("guards") else "",
            r["guards"]["full_name"] if r.get("guards") else "",
            r.get("amount", 0), r.get("reason", ""), r.get("recovery_method", ""),
            r.get("recovery_installments", 0), r.get("recovery_per_month", 0),
            r.get("total_recovered", 0), r.get("balance_outstanding", 0),
            "Yes" if r.get("is_fully_recovered") else "No",
        ])
    return _excel_response(rows, headers, "advances")
