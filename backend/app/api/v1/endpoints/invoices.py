from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import date, datetime

from app.core.auth import get_current_user, require_accounts, CurrentUser
from app.core.database import get_supabase

router = APIRouter()


def generate_invoice_number(company_name: str, billing_month: str, seq: int) -> str:
    prefix = "".join(w[0].upper() for w in company_name.split()[:2])
    month_code = billing_month.replace("-", "")[2:6]
    return f"INV/{prefix}/{month_code}/{str(seq).zfill(4)}"


@router.get("/")
async def list_invoices(
    company_id: Optional[str] = None,
    client_id: Optional[str] = None,
    status: Optional[str] = None,
    billing_month: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("invoices").select(
        "*, clients(name, gst_number), companies(name, gst_number)",
        count="exact"
    ).is_("deleted_at", "null")

    if company_id:
        query = query.eq("company_id", company_id)
    if client_id:
        query = query.eq("client_id", client_id)
    if status:
        query = query.eq("status", status)
    if billing_month:
        query = query.eq("billing_month", f"{billing_month}-01")

    query = query.order("created_at", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()

    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/")
async def create_invoice(
    client_id: str,
    company_id: str,
    billing_month: str,
    num_guards: int,
    rate_per_guard: float,
    ot_charges: float = 0,
    additional_charges: float = 0,
    additional_charges_description: Optional[str] = None,
    payment_terms_days: int = 30,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()

    # Check for duplicate
    existing = supabase.table("invoices").select("id").eq("client_id", client_id).eq("billing_month", f"{billing_month}-01").is_("deleted_at", "null").execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="Invoice already exists for this client and month")

    # Get company for GST
    company = supabase.table("companies").select("name, company_type").eq("id", company_id).single().execute()
    gst_applicable = company.data["company_type"] == "gst"

    # Sequence number
    count_res = supabase.table("invoices").select("id", count="exact").execute()
    seq = (count_res.count or 0) + 1
    inv_number = generate_invoice_number(company.data["name"], billing_month, seq)

    guard_charges = num_guards * rate_per_guard
    subtotal = guard_charges + ot_charges + additional_charges
    gst_rate = 18.0 if gst_applicable else 0
    gst_amount = round(subtotal * gst_rate / 100, 2) if gst_applicable else 0
    total = round(subtotal + gst_amount, 2)

    issued_date = date.today()
    due_date = date.fromordinal(issued_date.toordinal() + payment_terms_days)

    data = {
        "invoice_number": inv_number,
        "client_id": client_id,
        "company_id": company_id,
        "billing_month": f"{billing_month}-01",
        "num_guards": num_guards,
        "rate_per_guard": rate_per_guard,
        "ot_charges": ot_charges,
        "additional_charges": additional_charges,
        "additional_charges_description": additional_charges_description,
        "subtotal": subtotal,
        "gst_applicable": gst_applicable,
        "gst_rate": gst_rate,
        "gst_amount": gst_amount,
        "total_amount": total,
        "status": "draft",
        "issued_date": issued_date.isoformat(),
        "due_date": due_date.isoformat(),
    }

    result = supabase.table("invoices").insert(data).execute()
    return result.data[0]


@router.put("/{invoice_id}/status")
async def update_invoice_status(
    invoice_id: str,
    new_status: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    valid_statuses = ["draft", "generated", "sent", "paid", "partially_paid", "overdue"]
    if new_status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")

    supabase = get_supabase()
    result = supabase.table("invoices").update({"status": new_status}).eq("id", invoice_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return result.data[0]


@router.get("/outstanding")
async def outstanding_invoices(
    company_id: Optional[str] = None,
    aging_bucket: Optional[str] = None,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get all outstanding invoices with aging analysis."""
    supabase = get_supabase()
    query = supabase.table("invoice_outstanding").select("*")
    if company_id:
        query = query.eq("company_id", company_id)
    if aging_bucket:
        query = query.eq("aging_bucket", aging_bucket)
    query = query.gt("outstanding", 0)
    query = query.order("aging_days", desc=True)
    result = query.execute()
    return result.data
