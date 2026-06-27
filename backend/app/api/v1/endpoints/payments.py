from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime

from app.core.auth import get_current_user, require_accounts, CurrentUser
from app.core.database import get_supabase
from app.schemas.payments import PaymentCreate, PaymentUpdate, PaymentResponse

router = APIRouter()


@router.get("/")
async def list_payments(
    invoice_id: Optional[str] = None,
    payment_mode: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("payments").select(
        "*, invoices(invoice_number, client_id, clients(name))",
        count="exact"
    ).is_("deleted_at", "null")
    if invoice_id:
        query = query.eq("invoice_id", invoice_id)
    if payment_mode:
        query = query.eq("payment_mode", payment_mode)
    if date_from:
        query = query.gte("payment_date", date_from)
    if date_to:
        query = query.lte("payment_date", date_to)
    query = query.order("payment_date", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
async def record_payment(
    payment: PaymentCreate,
    current_user: CurrentUser = Depends(require_accounts),
):
    """Record a payment received against an invoice. Auto-updates invoice status."""
    supabase = get_supabase()
    data = payment.model_dump(mode="json")
    data["recorded_by"] = current_user.id

    result = supabase.table("payments").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to record payment")

    # Update invoice status based on total paid
    invoice = supabase.table("invoices").select("total_amount").eq("id", payment.invoice_id).single().execute()
    if invoice.data:
        all_payments = supabase.table("payments").select("amount").eq("invoice_id", payment.invoice_id).is_("deleted_at", "null").execute()
        total_paid = sum(float(p["amount"]) for p in all_payments.data)
        total_amount = float(invoice.data["total_amount"])

        if total_paid >= total_amount:
            new_status = "paid"
        elif total_paid > 0:
            new_status = "partially_paid"
        else:
            new_status = "generated"

        supabase.table("invoices").update({"status": new_status}).eq("id", payment.invoice_id).execute()

    return result.data[0]


@router.put("/{payment_id}", response_model=PaymentResponse)
async def update_payment(
    payment_id: str,
    payment: PaymentUpdate,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    data = {k: v for k, v in payment.model_dump(mode="json").items() if v is not None}
    result = supabase.table("payments").update(data).eq("id", payment_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Payment not found")
    return result.data[0]


@router.delete("/{payment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_payment(
    payment_id: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    supabase.table("payments").update({"deleted_at": datetime.utcnow().isoformat()}).eq("id", payment_id).execute()
