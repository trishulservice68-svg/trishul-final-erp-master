from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional
from datetime import date, datetime
import hashlib
import calendar

from app.core.database import get_supabase

router = APIRouter()


def verify_api_key(api_key: str = Query(...)):
    """Verify the read-only mobile API key."""
    supabase = get_supabase()
    key_hash = hashlib.md5(api_key.encode()).hexdigest()
    result = supabase.table("mobile_api_keys").select("id").eq("key_hash", key_hash).eq("is_active", True).execute()
    if not result.data:
        raise HTTPException(status_code=401, detail="Invalid or inactive API key")
    # Update last_used timestamp
    supabase.table("mobile_api_keys").update({"last_used_at": datetime.utcnow().isoformat()}).eq("id", result.data[0]["id"]).execute()
    return True


@router.get("/dashboard")
async def mobile_dashboard(
    _=Depends(verify_api_key),
):
    """Read-only dashboard for mobile app. No auth required, uses API key."""
    supabase = get_supabase()
    today = date.today()

    # ── Active Guards ──────────────────────────────────────────
    guards_q = supabase.table("guards").select("id", count="exact").eq("status", "active").is_("deleted_at", "null")
    active_guards = (guards_q.execute()).count or 0

    # ── Active Clients ─────────────────────────────────────────
    clients_q = supabase.table("clients").select("id", count="exact").eq("status", "active").is_("deleted_at", "null")
    active_clients = (clients_q.execute()).count or 0

    # ── Current month invoices ─────────────────────────────────
    current_month_start = today.replace(day=1).isoformat()
    inv_q = supabase.table("invoices").select("id, total_amount, status").gte("billing_month", current_month_start).is_("deleted_at", "null")
    inv_res = inv_q.execute()
    invoices = inv_res.data or []

    monthly_revenue = sum(float(inv.get("total_amount") or 0) for inv in invoices)
    total_invoices = len(invoices)
    paid_invoices = sum(1 for inv in invoices if inv.get("status") == "paid")
    pending_invoices = total_invoices - paid_invoices

    # ── Collection (paid invoices) ─────────────────────────────
    paid_inv_q = supabase.table("invoices").select("total_amount").eq("status", "paid").gte("billing_month", current_month_start).is_("deleted_at", "null")
    paid_inv_res = paid_inv_q.execute()
    collection_received = sum(float(inv.get("total_amount") or 0) for inv in paid_inv_res.data)
    outstanding = max(monthly_revenue - collection_received, 0)

    # ── Revenue trend (last 6 months for mobile compact view) ──
    revenue_trend = []
    for i in range(5, -1, -1):
        m_date = date(today.year, today.month, 1)
        if today.month - i <= 0:
            m_date = date(today.year - 1, 12 + today.month - i, 1)
        else:
            m_date = date(today.year, today.month - i, 1)

        ms = m_date.strftime("%Y-%m-01")
        ml = m_date.strftime("%b")
        dm = calendar.monthrange(m_date.year, m_date.month)[1]
        me = m_date.strftime(f"%Y-%m-{dm}")

        inv = supabase.table("invoices").select("total_amount, status").gte("billing_month", ms).lte("billing_month", me).is_("deleted_at", "null").execute()
        rows = inv.data or []
        rev = sum(float(r.get("total_amount") or 0) for r in rows)
        rec = sum(float(r.get("total_amount") or 0) for r in rows if r.get("status") == "paid")
        total_inv = len(rows)
        paid_inv = sum(1 for r in rows if r.get("status") == "paid")

        revenue_trend.append({
            "month": ml,
            "revenue": round(rev, 2),
            "collection": round(rec, 2),
            "total_invoices": total_inv,
            "paid_invoices": paid_inv,
            "unpaid_invoices": total_inv - paid_inv,
        })

    return {
        "summary": {
            "monthly_revenue": round(monthly_revenue, 2),
            "collection_received": round(collection_received, 2),
            "outstanding": round(outstanding, 2),
            "total_invoices": total_invoices,
            "paid_invoices": paid_invoices,
            "pending_invoices": pending_invoices,
            "active_guards": active_guards,
            "active_clients": active_clients,
        },
        "chart": revenue_trend,
    }


# ── Future: Push Notification Registration (placeholder) ────
@router.post("/register-device")
async def register_device(
    fcm_token: str = Query(...),
    device_name: Optional[str] = None,
    _=Depends(verify_api_key),
):
    """Register device for push notifications (FCM token)."""
    supabase = get_supabase()
    # Upsert: if token already exists, update it
    supabase.table("mobile_devices").upsert({
        "fcm_token": fcm_token,
        "device_name": device_name or "Unknown",
        "last_active_at": datetime.utcnow().isoformat(),
    }, on_conflict="fcm_token").execute()
    return {"message": "Device registered for notifications"}


# ── Future: Notification preferences (placeholder) ──────────
@router.get("/pending-invoices")
async def pending_invoices(
    _=Depends(verify_api_key),
):
    """Get count and total amount of pending invoices for notification."""
    supabase = get_supabase()
    today = date.today()
    current_month_start = today.replace(day=1).isoformat()

    result = supabase.table("invoices").select("total_amount").in_("status", ["generated", "sent", "overdue", "partially_paid"]).is_("deleted_at", "null").execute()

    pending_list = result.data or []
    total = len(pending_list)
    amount = sum(float(inv.get("total_amount") or 0) for inv in pending_list)

    return {"total_pending": total, "total_amount": round(amount, 2)}
