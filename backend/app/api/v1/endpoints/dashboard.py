from fastapi import APIRouter, Depends, Query
from typing import Optional
from datetime import datetime, date
import calendar

from app.core.auth import get_current_user, CurrentUser
from app.core.database import get_supabase

router = APIRouter()


@router.get("/summary")
async def dashboard_summary(
    company_id: Optional[str] = None,
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Main dashboard: financial + operational KPIs.
    If company_id is provided, scoped to that company.
    Otherwise returns group consolidated view.
    """
    supabase = get_supabase()
    today = date.today()
    current_month_start = today.replace(day=1).isoformat()
    current_month = today.strftime("%Y-%m")

    # ── Active Guards ──────────────────────────────────────────
    guards_q = supabase.table("guards").select("id", count="exact").eq("status", "active").is_("deleted_at", "null")
    active_guards = (guards_q.execute()).count or 0

    # ── Active Clients ─────────────────────────────────────────
    clients_q = supabase.table("clients").select("id", count="exact").eq("status", "active").is_("deleted_at", "null")
    if company_id:
        clients_q = clients_q.eq("company_id", company_id)
    active_clients = (clients_q.execute()).count or 0

    # ── Open Vacancies (Required - Deployed) ──────────────────
    sites_res = supabase.table("sites").select("guards_required").eq("status", "active").is_("deleted_at", "null").execute()
    total_required = sum(s["guards_required"] for s in sites_res.data)
    deployed_count = supabase.table("deployments").select("id", count="exact").eq("is_active", True).is_("deleted_at", "null").execute().count or 0
    open_vacancies = max(total_required - deployed_count, 0)

    # ── Monthly Revenue (current month invoices) ───────────────
    inv_q = supabase.table("invoices").select("total_amount").gte("billing_month", current_month_start).is_("deleted_at", "null")
    if company_id:
        inv_q = inv_q.eq("company_id", company_id)
    inv_res = inv_q.execute()
    monthly_revenue = sum(float(i.get("total_amount") or 0) for i in inv_res.data)

    # ── Outstanding Receivables ────────────────────────────────
    outstanding_q = supabase.table("invoice_outstanding").select("outstanding, aging_bucket")
    if company_id:
        outstanding_q = outstanding_q.eq("company_id", company_id)
    outstanding_res = outstanding_q.execute()

    total_outstanding = sum(float(r.get("outstanding") or 0) for r in outstanding_res.data)
    aging = {"current": 0, "0_30": 0, "31_60": 0, "61_90": 0, "90_plus": 0}
    for r in outstanding_res.data:
        bucket = r.get("aging_bucket") or "current"
        aging[bucket] = aging.get(bucket, 0) + float(r.get("outstanding") or 0)

    # ── Collection this month ─────────────────────────────────
    pay_q = supabase.table("payments").select("amount").gte("payment_date", current_month_start).is_("deleted_at", "null")
    pay_res = pay_q.execute()
    collection_received = sum(float(p.get("amount") or 0) for p in pay_res.data)

    # ── Payroll Cost (latest run) ─────────────────────────────
    pr_q = supabase.table("payroll_runs").select("total_net, total_gross").order("payroll_month", desc=True).limit(1)
    if company_id:
        pr_q = pr_q.eq("company_id", company_id)
    pr_res = pr_q.execute()
    payroll_cost = float(pr_res.data[0].get("total_net", 0)) if pr_res.data else 0

    # ── Profit Estimate ────────────────────────────────────────
    profit_estimate = monthly_revenue - payroll_cost

    # ── Revenue trend (last 6 months) ─────────────────────────
    revenue_trend = []
    for i in range(5, -1, -1):
        m_date = date(today.year, today.month, 1)
        if today.month - i <= 0:
            m_date = date(today.year - 1, 12 + today.month - i, 1)
        else:
            m_date = date(today.year, today.month - i, 1)

        month_start_str = m_date.strftime("%Y-%m-01")
        month_label = m_date.strftime("%b %Y")
        days_in_m = calendar.monthrange(m_date.year, m_date.month)[1]
        month_end_str = m_date.strftime(f"%Y-%m-{days_in_m}")

        inv_trend_q = supabase.table("invoices").select("total_amount").gte("billing_month", month_start_str).lte("billing_month", month_end_str).is_("deleted_at", "null")
        if company_id:
            inv_trend_q = inv_trend_q.eq("company_id", company_id)
        trend_res = inv_trend_q.execute()
        rev = sum(float(r.get("total_amount") or 0) for r in trend_res.data)

        pay_trend_q = supabase.table("payments").select("amount").gte("payment_date", month_start_str).lte("payment_date", month_end_str).is_("deleted_at", "null")
        pay_trend_res = pay_trend_q.execute()
        col = sum(float(r.get("amount") or 0) for r in pay_trend_res.data)

        revenue_trend.append({"month": month_label, "revenue": rev, "collection": col})

    return {
        "financial": {
            "monthly_revenue": monthly_revenue,
            "collection_received": collection_received,
            "outstanding_receivables": total_outstanding,
            "payroll_cost": payroll_cost,
            "profit_estimate": profit_estimate,
            "aging_buckets": aging,
        },
        "operational": {
            "active_guards": active_guards,
            "active_clients": active_clients,
            "open_vacancies": open_vacancies,
            "total_sites": len(sites_res.data),
            "deployment_rate": round(deployed_count / max(total_required, 1) * 100, 1),
        },
        "charts": {
            "revenue_trend": revenue_trend,
        },
    }


@router.get("/attrition")
async def guard_attrition(
    months: int = Query(6, ge=1, le=12),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Guard attrition data for the last N months."""
    supabase = get_supabase()
    today = date.today()
    result = []

    for i in range(months - 1, -1, -1):
        if today.month - i <= 0:
            m_date = date(today.year - 1, 12 + today.month - i, 1)
        else:
            m_date = date(today.year, today.month - i, 1)

        days_in_m = calendar.monthrange(m_date.year, m_date.month)[1]
        month_start = m_date.strftime("%Y-%m-01")
        month_end = m_date.strftime(f"%Y-%m-{days_in_m}")

        # Guards who joined
        joined = supabase.table("guards").select("id", count="exact").gte("joining_date", month_start).lte("joining_date", month_end).execute().count or 0

        result.append({
            "month": m_date.strftime("%b %Y"),
            "joined": joined,
        })

    return result
