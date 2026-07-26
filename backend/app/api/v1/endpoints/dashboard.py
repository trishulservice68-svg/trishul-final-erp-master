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
    month: Optional[str] = None,  # YYYY-MM — if not provided, defaults to current month
    current_user: CurrentUser = Depends(get_current_user),
):
    """
    Main dashboard: financial + operational KPIs, scoped to a month.
    If no month is provided, defaults to the current month.
    """
    supabase = get_supabase()
    today = date.today()

    # Determine the month scope
    if month:
        try:
            year_str, month_str = month.split("-")
            scope_year = int(year_str)
            scope_month = int(month_str)
            scope_start = f"{month}-01"
            days_in_scope = calendar.monthrange(scope_year, scope_month)[1]
            scope_end = f"{month}-{days_in_scope}"
        except (ValueError, IndexError):
            scope_start = today.replace(day=1).isoformat()
            scope_end = today.isoformat()
    else:
        scope_start = today.replace(day=1).isoformat()
        scope_month = today.month
        scope_year = today.year
        days_in_scope = calendar.monthrange(scope_year, scope_month)[1]
        scope_end = f"{scope_year}-{scope_month:02d}-{days_in_scope}"

    # ── Active Guards ──────────────────────────────────────────
    guards_q = supabase.table("guards").select("id", count="exact").eq("status", "active").is_("deleted_at", "null")
    active_guards = (guards_q.execute()).count or 0

    # ── Active Clients ─────────────────────────────────────────
    clients_q = supabase.table("clients").select("id", count="exact").eq("status", "active").is_("deleted_at", "null")
    if company_id:
        clients_q = clients_q.eq("company_id", company_id)
    active_clients = (clients_q.execute()).count or 0

    # ── Invoices for the scope month ───────────────────────────
    inv_q = supabase.table("invoices").select("id, total_amount, status").gte("billing_month", scope_start).lte("billing_month", scope_end).is_("deleted_at", "null")
    if company_id:
        inv_q = inv_q.eq("company_id", company_id)
    inv_res = inv_q.execute()
    invoices = inv_res.data or []

    monthly_revenue = sum(float(inv.get("total_amount") or 0) for inv in invoices)
    total_invoices = len(invoices)
    paid_invoices = sum(1 for inv in invoices if inv.get("status") == "paid")

    # ── Collection = sum of amounts from invoices marked paid ──
    # Get total amount from invoices with status = 'paid' for the scope month
    paid_inv_q = supabase.table("invoices").select("total_amount").eq("status", "paid").gte("billing_month", scope_start).lte("billing_month", scope_end).is_("deleted_at", "null")
    if company_id:
        paid_inv_q = paid_inv_q.eq("company_id", company_id)
    paid_inv_res = paid_inv_q.execute()
    collection_received = sum(float(inv.get("total_amount") or 0) for inv in paid_inv_res.data)

    # ── Outstanding = Revenue - Collection ─────────────────────
    outstanding_receivables = max(monthly_revenue - collection_received, 0)

    # ── Payroll Cost (latest run) ─────────────────────────────
    pr_q = supabase.table("payroll_runs").select("total_net").order("payroll_month", desc=True).limit(1)
    if company_id:
        pr_q = pr_q.eq("company_id", company_id)
    pr_res = pr_q.execute()
    payroll_cost = float(pr_res.data[0].get("total_net", 0)) if pr_res.data else 0

    # ── Profit Estimate ────────────────────────────────────────
    profit_estimate = monthly_revenue - payroll_cost

    # ── Financial Year Trend (April to March) ─────────────────
    # Determine current financial year: starts April of current/previous year
    fy_start_year = today.year if today.month >= 4 else today.year - 1
    fy_label = f"FY {fy_start_year}-{fy_start_year + 1 - 2000}"

    revenue_trend = []
    for i in range(12):
        # Month 0 = April, Month 11 = March
        m = 4 + i  # 4=April, 5=May, ..., 15=March
        year_offset = 0
        if m > 12:
            m = m - 12
            year_offset = 1
        m_date = date(fy_start_year + year_offset, m, 1)

        month_start_str = m_date.strftime("%Y-%m-01")
        month_label = m_date.strftime("%b %y")  # e.g. "Apr 26", "May 26"
        days_in_m = calendar.monthrange(m_date.year, m_date.month)[1]
        month_end_str = m_date.strftime(f"%Y-%m-{days_in_m}")

        # Don't include future months (after current month)
        if m_date > today:
            revenue_trend.append({
                "month": month_label,
                "invoice_raised": 0,
                "amount_received": 0,
            })
            continue

        # Invoice raised (total amount of invoices for this month)
        inv_trend_q = supabase.table("invoices").select("total_amount").gte("billing_month", month_start_str).lte("billing_month", month_end_str).is_("deleted_at", "null")
        if company_id:
            inv_trend_q = inv_trend_q.eq("company_id", company_id)
        trend_res = inv_trend_q.execute()
        rev = sum(float(r.get("total_amount") or 0) for r in trend_res.data)

        # Amount received (invoices marked paid for this month)
        col_trend_q = supabase.table("invoices").select("total_amount").eq("status", "paid").gte("billing_month", month_start_str).lte("billing_month", month_end_str).is_("deleted_at", "null")
        if company_id:
            col_trend_q = col_trend_q.eq("company_id", company_id)
        col_trend_res = col_trend_q.execute()
        col = sum(float(r.get("total_amount") or 0) for r in col_trend_res.data)

        revenue_trend.append({
            "month": month_label,
            "invoice_raised": rev,
            "amount_received": col,
        })

    return {
        "financial": {
            "monthly_revenue": monthly_revenue,
            "collection_received": collection_received,
            "outstanding_receivables": outstanding_receivables,
            "total_invoices": total_invoices,
            "paid_invoices": paid_invoices,
            "payroll_cost": payroll_cost,
            "profit_estimate": profit_estimate,
        },
        "operational": {
            "active_guards": active_guards,
            "active_clients": active_clients,
        },
        "charts": {
            "revenue_trend": revenue_trend,
        },
    }
