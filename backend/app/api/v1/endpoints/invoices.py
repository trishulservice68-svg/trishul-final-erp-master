from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import date, datetime

from app.core.auth import get_current_user, require_accounts, CurrentUser
from app.core.database import get_supabase
from app.schemas.invoices import InvoiceCreate, InvoiceUpdate

router = APIRouter()


def generate_invoice_number(company_name: str, billing_month: str, seq: int) -> str:
    prefix = "".join(w[0].upper() for w in company_name.split()[:2])
    month_code = billing_month.replace("-", "")[2:6]
    return f"INV/{prefix}/{month_code}/{str(seq).zfill(4)}"


def _compute_totals(line_items, ot_charges, additional_charges, gst_applicable):
    """Compute per-line amount, subtotal, GST and grand total."""
    items = []
    line_total = 0.0
    for idx, li in enumerate(line_items):
        amount = round(float(li.quantity) * float(li.rate), 2)
        line_total += amount
        items.append({
            "sort_order": li.sort_order if li.sort_order is not None else idx,
            "description": li.description,
            "quantity": float(li.quantity),
            "unit": li.unit or "G",
            "rate": float(li.rate),
            "amount": amount,
        })

    subtotal = round(line_total + float(ot_charges or 0) + float(additional_charges or 0), 2)
    gst_rate = 18.0 if gst_applicable else 0.0
    gst_amount = round(subtotal * gst_rate / 100, 2) if gst_applicable else 0.0
    total = round(subtotal + gst_amount, 2)
    # num_guards = sum of positive guard-line quantities (for list display)
    num_guards = int(sum(i["quantity"] for i in items if i["unit"] == "G" and i["quantity"] > 0))
    return items, subtotal, gst_rate, gst_amount, total, num_guards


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


@router.get("/prefill")
async def prefill_from_deployments(
    client_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Suggest invoice line items from a client's active deployments.

    Join path: clients -> sites -> deployments (is_active) -> guards.
    Rate is left at 0 (no billing rate is stored) for the user to fill in.
    """
    supabase = get_supabase()

    sites_res = supabase.table("sites").select("id").eq("client_id", client_id).is_("deleted_at", "null").execute()
    site_ids = [s["id"] for s in (sites_res.data or [])]

    guard_count = 0
    if site_ids:
        dep_res = supabase.table("deployments").select("id", count="exact") \
            .in_("site_id", site_ids).eq("is_active", True).is_("deleted_at", "null").execute()
        guard_count = dep_res.count or 0

    line_items = []
    if guard_count > 0:
        line_items.append({
            "description": "Security Guard",
            "quantity": guard_count,
            "unit": "G",
            "rate": 0,
        })

    return {"client_id": client_id, "active_guards": guard_count, "line_items": line_items}


@router.get("/{invoice_id}")
async def get_invoice(
    invoice_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Full invoice with client, company and ordered line items — for the print page."""
    supabase = get_supabase()
    result = supabase.table("invoices").select(
        "*, clients(*), companies(*)"
    ).eq("id", invoice_id).is_("deleted_at", "null").single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Invoice not found")

    items_res = supabase.table("invoice_line_items").select("*") \
        .eq("invoice_id", invoice_id).order("sort_order").execute()
    invoice = result.data
    invoice["line_items"] = items_res.data or []
    return invoice


@router.post("/", status_code=status.HTTP_201_CREATED)
async def create_invoice(
    payload: InvoiceCreate,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()

    # Get company for GST + invoice-number prefix
    company = supabase.table("companies").select("name, company_type").eq("id", payload.company_id).single().execute()
    if not company.data:
        raise HTTPException(status_code=404, detail="Company not found")
    gst_applicable = company.data["company_type"] == "gst"

    # Invoice number: use provided, else auto-generate (+ duplicate guard when auto)
    if payload.invoice_number:
        inv_number = payload.invoice_number
    else:
        existing = supabase.table("invoices").select("id") \
            .eq("client_id", payload.client_id).eq("billing_month", f"{payload.billing_month}-01") \
            .is_("deleted_at", "null").execute()
        if existing.data:
            raise HTTPException(status_code=400, detail="Invoice already exists for this client and month")
        count_res = supabase.table("invoices").select("id", count="exact").execute()
        seq = (count_res.count or 0) + 1
        inv_number = generate_invoice_number(company.data["name"], payload.billing_month, seq)

    items, subtotal, gst_rate, gst_amount, total, num_guards = _compute_totals(
        payload.line_items, payload.ot_charges, payload.additional_charges, gst_applicable
    )

    issued = payload.issued_date or date.today()
    due_date = date.fromordinal(issued.toordinal() + (payload.payment_terms_days or 30))

    data = {
        "invoice_number": inv_number,
        "client_id": payload.client_id,
        "company_id": payload.company_id,
        "billing_month": f"{payload.billing_month}-01",
        "num_guards": num_guards,
        "rate_per_guard": 0,
        "ot_charges": payload.ot_charges,
        "additional_charges": payload.additional_charges,
        "additional_charges_description": payload.additional_charges_description,
        "subtotal": subtotal,
        "gst_applicable": gst_applicable,
        "gst_rate": gst_rate,
        "gst_amount": gst_amount,
        "total_amount": total,
        "status": "generated",
        "issued_date": issued.isoformat(),
        "due_date": due_date.isoformat(),
        "remarks": payload.remarks,
        "notes": payload.notes,
        "consignee_name": payload.consignee_name,
        "consignee_address": payload.consignee_address,
    }

    result = supabase.table("invoices").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create invoice")
    invoice = result.data[0]

    if items:
        for it in items:
            it["invoice_id"] = invoice["id"]
        supabase.table("invoice_line_items").insert(items).execute()

    invoice["line_items"] = items
    return invoice


@router.put("/{invoice_id}")
async def update_invoice(
    invoice_id: str,
    payload: InvoiceUpdate,
    current_user: CurrentUser = Depends(require_accounts),
):
    """Full edit — works in any status. When line_items is provided the existing
    rows are replaced and totals recomputed."""
    supabase = get_supabase()

    existing = supabase.table("invoices").select("*").eq("id", invoice_id).is_("deleted_at", "null").single().execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Invoice not found")
    current = existing.data

    data = payload.model_dump(mode="json", exclude_unset=True, exclude={"line_items"})

    # Normalize billing_month "YYYY-MM" -> date
    if data.get("billing_month"):
        data["billing_month"] = f"{data['billing_month']}-01"

    # Determine GST from the (possibly updated) company
    company_id = data.get("company_id", current["company_id"])
    company = supabase.table("companies").select("company_type").eq("id", company_id).single().execute()
    gst_applicable = bool(company.data and company.data["company_type"] == "gst")

    # Recompute totals when line items or charge fields change
    if payload.line_items is not None:
        ot = data.get("ot_charges", current.get("ot_charges") or 0)
        add = data.get("additional_charges", current.get("additional_charges") or 0)
        items, subtotal, gst_rate, gst_amount, total, num_guards = _compute_totals(
            payload.line_items, ot, add, gst_applicable
        )
        data.update({
            "subtotal": subtotal,
            "gst_applicable": gst_applicable,
            "gst_rate": gst_rate,
            "gst_amount": gst_amount,
            "total_amount": total,
            "num_guards": num_guards,
            "rate_per_guard": 0,
        })
        # Replace line items
        supabase.table("invoice_line_items").delete().eq("invoice_id", invoice_id).execute()
        for it in items:
            it["invoice_id"] = invoice_id
        if items:
            supabase.table("invoice_line_items").insert(items).execute()

    # Recompute due_date if issued_date or terms changed
    if "issued_date" in data or "payment_terms_days" in data:
        issued_str = data.get("issued_date") or current.get("issued_date")
        terms = data.get("payment_terms_days", 30)
        if issued_str:
            issued = date.fromisoformat(issued_str)
            data["due_date"] = date.fromordinal(issued.toordinal() + int(terms or 30)).isoformat()

    data["updated_at"] = datetime.utcnow().isoformat()
    # payment_terms_days is not a column on invoices — drop before update
    data.pop("payment_terms_days", None)

    result = supabase.table("invoices").update(data).eq("id", invoice_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Invoice not found")

    invoice = result.data[0]
    items_res = supabase.table("invoice_line_items").select("*").eq("invoice_id", invoice_id).order("sort_order").execute()
    invoice["line_items"] = items_res.data or []
    return invoice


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


@router.delete("/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_invoice(
    invoice_id: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    supabase.table("invoices").update({"deleted_at": datetime.utcnow().isoformat()}).eq("id", invoice_id).execute()
