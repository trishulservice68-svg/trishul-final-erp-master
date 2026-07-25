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
    current_user: CurrentUser = Depends(require_accounts),
):
    """
    Generate payslips for a given month.
    - Creates one payslip row per guard who has monthly_attendance for that month
    - If a payslip already exists for a guard+month, it is UPSERTED (regenerated)
    - Only blocks current month (can't generate for a month that hasn't ended)
    - Calculation: Gross = Basic Salary - Absent Deduction; Net = Gross - Kharchi
    """
    supabase = get_supabase()

    month_start = f"{payroll_month}-01"
    year, month = payroll_month.split("-")
    days_in_month = calendar.monthrange(int(year), int(month))[1]

    # ---------- VALIDATION ----------
    today = date.today()
    current_month_str = today.strftime("%Y-%m")
    if payroll_month == current_month_str:
        raise HTTPException(status_code=400, detail=f"Cannot generate payslip for current month ({payroll_month}). Pick a month that has ended.")
    if payroll_month > current_month_str:
        raise HTTPException(status_code=400, detail=f"Cannot generate payslip for future month ({payroll_month}).")

    # ---------- FETCH ATTENDANCE ----------
    monthly_res = supabase.table("monthly_attendance").select(
        "guard_id, total_working_days, present_days, absent_days"
    ).eq("month", month_start).execute()
    monthly_by_guard = {m["guard_id"]: m for m in (monthly_res.data or [])}

    if not monthly_by_guard:
        raise HTTPException(status_code=400, detail=f"No attendance records found for {payroll_month}. Fill attendance first.")

    # ---------- FETCH GUARDS ----------
    guard_ids = list(monthly_by_guard.keys())
    guards_result = supabase.table("guards").select(
        "id, full_name, basic_salary"
    ).in_("id", guard_ids).is_("deleted_at", "null").execute()
    guards_by_id = {g["id"]: g for g in (guards_result.data or [])}

    # ---------- CALCULATE & UPSERT PAYSLIPS ----------
    payslips_processed = 0

    for guard_id, att in monthly_by_guard.items():
        guard = guards_by_id.get(guard_id)
        if not guard:
            continue

        basic = float(guard.get("basic_salary", 0))
        days_present = float(att.get("present_days", 0) or 0)
        days_absent = float(att.get("absent_days", 0) or 0)
        total_working_days = float(att.get("total_working_days", 0) or 0)

        if days_present == 0:
            continue

        if total_working_days == 0:
            total_working_days = days_in_month

        # GROSS = Basic Salary - Absent Deduction
        per_day = basic / total_working_days
        absent_deduction = per_day * days_absent
        gross_pay = basic - absent_deduction

        # KHARCHI deduction
        adv_result = supabase.table("advances").select("id, balance_outstanding, recovery_per_month, total_recovered").eq(
            "guard_id", guard_id
        ).eq("is_fully_recovered", False).execute()
        advance_deduction = 0
        advance_updates = []

        for adv in adv_result.data:
            monthly_recovery = float(adv.get("recovery_per_month") or adv.get("balance_outstanding") or 0)
            bal_outstanding = float(adv.get("balance_outstanding", 0))
            recovery_amount = min(monthly_recovery, bal_outstanding)
            if recovery_amount <= 0:
                continue
            advance_deduction += recovery_amount
            advance_updates.append({
                "id": adv["id"],
                "amount": recovery_amount,
                "total_recovered_before": float(adv.get("total_recovered", 0)),
                "balance_before": bal_outstanding,
            })

        net_pay = max(gross_pay - advance_deduction, 0)

        # UPSERT the payslip record
        supabase.table("payslips").upsert({
            "guard_id": guard_id,
            "month": month_start,
            "days_present": days_present,
            "days_absent": days_absent,
            "total_working_days": total_working_days,
            "basic_salary": basic,
            "absent_deduction": round(absent_deduction, 2),
            "advance_deduction": round(advance_deduction, 2),
            "gross_pay": round(gross_pay, 2),
            "net_pay": round(net_pay, 2),
            "status": "pending",
        }, on_conflict="guard_id,month").execute()

        # Update advance recoveries
        for au in advance_updates:
            new_total = au["total_recovered_before"] + au["amount"]
            supabase.table("advances").update({"total_recovered": round(new_total, 2)}).eq("id", au["id"]).execute()
            if au["balance_before"] - au["amount"] <= 0.01:
                supabase.table("advances").update({"is_fully_recovered": True}).eq("id", au["id"]).execute()

        payslips_processed += 1

    return {
        "message": "Payslips generated successfully",
        "month": payroll_month,
        "total_guards": payslips_processed,
    }


@router.get("/payslips")
async def list_payslips(
    month: str = Query(...),  # YYYY-MM
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get all payslips for a given month — one row per guard."""
    supabase = get_supabase()
    month_start = f"{month}-01"

    result = supabase.table("payslips").select(
        "*, guards(full_name, employee_code)"
    ).eq("month", month_start).order("generated_at", desc=False).execute()

    return {"items": result.data}


@router.put("/payslips/{payslip_id}/status")
async def update_payslip_status(
    payslip_id: str,
    status: str = Query(..., regex="^(pending|paid|hold)$"),
    current_user: CurrentUser = Depends(require_accounts),
):
    """Update individual payslip status: pending, paid, or hold."""
    supabase = get_supabase()
    existing = supabase.table("payslips").select("id").eq("id", payslip_id).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Payslip not found")

    supabase.table("payslips").update({"status": status}).eq("id", payslip_id).execute()
    return {"message": f"Payslip status updated to '{status}'"}
