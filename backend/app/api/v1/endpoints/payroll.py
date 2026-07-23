from fastapi import APIRouter, Depends, HTTPException, status, Query
from typing import Optional
from datetime import date, datetime
import calendar

from app.core.auth import get_current_user, require_accounts, CurrentUser
from app.core.database import get_supabase

router = APIRouter()


@router.post("/generate")
async def generate_payroll(
    payroll_month: str,  # YYYY-MM
    company_id: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    """
    Generate payroll for a given month and company.
    Pulls attendance, advances, and uniform deductions automatically.
    """
    supabase = get_supabase()

    month_start = f"{payroll_month}-01"
    year, month = payroll_month.split("-")
    days_in_month = calendar.monthrange(int(year), int(month))[1]
    month_end = f"{payroll_month}-{days_in_month}"

    # Check if payroll already exists
    existing = supabase.table("payroll_runs").select("id").eq("payroll_month", month_start).eq("company_id", company_id).execute()
    if existing.data:
        raise HTTPException(status_code=400, detail="Payroll already exists for this month. Delete or reset to regenerate.")

    # Get all active guards (we need to figure out which guards are linked to this company via their site deployments)
    guards_result = supabase.table("guards").select("id, basic_salary, hra, allowance").eq("status", "active").is_("deleted_at", "null").execute()
    guards = guards_result.data

    # Monthly attendance for this month, keyed by guard_id
    monthly_res = supabase.table("monthly_attendance").select(
        "guard_id, total_working_days, present_days, absent_days, ot_hours"
    ).eq("month", month_start).execute()
    monthly_by_guard = {m["guard_id"]: m for m in (monthly_res.data or [])}

    payroll_entries = []
    total_gross = 0
    total_deductions_sum = 0
    total_net = 0

    for guard in guards:
        guard_id = guard["id"]
        basic = float(guard.get("basic_salary", 0))
        hra = float(guard.get("hra", 0))
        allowance = float(guard.get("allowance", 0))

        # Get monthly attendance for this guard
        att = monthly_by_guard.get(guard_id)
        if not att:
            continue  # No attendance recorded this month

        days_present = float(att.get("present_days", 0) or 0)
        days_absent = float(att.get("absent_days", 0) or 0)
        ot_hours = float(att.get("ot_hours", 0) or 0)
        total_working_days = float(att.get("total_working_days", 0) or 0)

        if days_present == 0:
            continue  # Skip guards with zero present days

        # Calculate proportional salary: per-day = basic / total working days entered
        working_denominator = total_working_days if total_working_days > 0 else days_in_month
        per_day_basic = basic / working_denominator
        earned_basic = per_day_basic * days_present
        earned_hra = (hra / working_denominator) * days_present
        earned_allowance = (allowance / working_denominator) * days_present

        # OT: assume OT rate = basic / (26 * 8) per hour
        ot_rate = basic / (26 * 8)
        ot_amount = ot_hours * ot_rate * 2  # 2x rate for OT

        gross = earned_basic + earned_hra + earned_allowance + ot_amount

        # Advances
        adv_result = supabase.table("advances").select("id, balance_outstanding, recovery_per_month").eq("guard_id", guard_id).eq("is_fully_recovered", False).execute()
        advance_deduction = 0
        for adv in adv_result.data:
            monthly_recovery = float(adv.get("recovery_per_month") or adv.get("balance_outstanding") or 0)
            advance_deduction += min(monthly_recovery, float(adv["balance_outstanding"] or 0))

        # Uniform deductions
        uni_result = supabase.table("uniform_issuances").select("balance_deduction, deduction_amount, deduction_months").eq("guard_id", guard_id).execute()
        uniform_deduction = 0
        for uni in uni_result.data:
            if float(uni.get("balance_deduction", 0)) > 0:
                monthly_ded = float(uni["deduction_amount"]) / max(uni.get("deduction_months", 1), 1)
                uniform_deduction += min(monthly_ded, float(uni["balance_deduction"]))

        # PF (12% of basic, if applicable)
        pf_deduction = round(earned_basic * 0.12, 2) if earned_basic > 0 else 0
        # ESIC (0.75% of gross if gross <= 21000)
        esic_deduction = round(gross * 0.0075, 2) if gross <= 21000 else 0

        total_ded = advance_deduction + uniform_deduction + pf_deduction + esic_deduction
        net = max(gross - total_ded, 0)

        total_gross += gross
        total_deductions_sum += total_ded
        total_net += net

        payroll_entries.append({
            "guard_id": guard_id,
            "payroll_month": month_start,
            "days_present": days_present,
            "days_absent": days_absent,
            "days_half": 0,
            "ot_hours": ot_hours,
            "basic_salary": round(earned_basic, 2),
            "hra": round(earned_hra, 2),
            "allowance": round(earned_allowance, 2),
            "ot_amount": round(ot_amount, 2),
            "gross_salary": round(gross, 2),
            "advance_deduction": round(advance_deduction, 2),
            "uniform_deduction": round(uniform_deduction, 2),
            "pf_deduction": pf_deduction,
            "esic_deduction": esic_deduction,
            "other_deduction": 0,
            "total_deductions": round(total_ded, 2),
            "net_salary": round(net, 2),
        })

    # Create payroll run
    run_result = supabase.table("payroll_runs").insert({
        "payroll_month": month_start,
        "company_id": company_id,
        "total_guards": len(payroll_entries),
        "total_gross": round(total_gross, 2),
        "total_deductions": round(total_deductions_sum, 2),
        "total_net": round(total_net, 2),
        "status": "draft",
        "generated_at": datetime.utcnow().isoformat(),
        "generated_by": current_user.id,
    }).execute()

    run_id = run_result.data[0]["id"]

    # Insert entries with run_id
    for entry in payroll_entries:
        entry["payroll_run_id"] = run_id

    if payroll_entries:
        supabase.table("payroll_entries").insert(payroll_entries).execute()

    return {
        "message": "Payroll generated successfully",
        "run_id": run_id,
        "total_guards": len(payroll_entries),
        "total_gross": round(total_gross, 2),
        "total_net": round(total_net, 2),
    }


@router.get("/runs")
async def list_payroll_runs(
    company_id: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=50),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List all payroll runs."""
    supabase = get_supabase()
    query = supabase.table("payroll_runs").select("*, companies(name)", count="exact")
    if company_id:
        query = query.eq("company_id", company_id)
    query = query.order("payroll_month", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count}


@router.get("/runs/{run_id}/entries")
async def get_payroll_entries(
    run_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get all payroll entries for a run."""
    supabase = get_supabase()
    result = supabase.table("payroll_entries").select("*, guards(full_name, employee_code, bank_name, account_number, ifsc_code)").eq("payroll_run_id", run_id).execute()
    return result.data


@router.get("/runs/{run_id}/salary-register")
async def salary_register(
    run_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Generate salary register data for export."""
    supabase = get_supabase()
    result = supabase.table("payroll_entries").select(
        "payroll_month, days_present, days_absent, days_half, ot_hours, basic_salary, hra, allowance, ot_amount, gross_salary, advance_deduction, uniform_deduction, pf_deduction, esic_deduction, total_deductions, net_salary, guards(employee_code, full_name, bank_name, account_number, ifsc_code)"
    ).eq("payroll_run_id", run_id).execute()

    return {
        "run_id": run_id,
        "entries": result.data,
    }
