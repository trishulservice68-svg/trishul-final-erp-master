from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from typing import Optional, List
from datetime import date, datetime
import io
import openpyxl

from app.core.auth import get_current_user, require_operations, CurrentUser
from app.core.database import get_supabase
from app.schemas.attendance import (
    AttendanceCreate,
    AttendanceUpdate,
    AttendanceResponse,
    AttendanceBulkCreate,
    MonthlyAttendanceBulk,
    MonthlyAttendanceUpdate,
    WeeklyAttendanceBulk,
)

router = APIRouter()


@router.get("/")
async def list_attendance(
    site_id: Optional[str] = None,
    guard_id: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("attendance").select(
        "*, guards(full_name, employee_code), sites(name)",
        count="exact"
    )
    if site_id:
        query = query.eq("site_id", site_id)
    if guard_id:
        query = query.eq("guard_id", guard_id)
    if date_from:
        query = query.gte("date", date_from)
    if date_to:
        query = query.lte("date", date_to)
    query = query.order("date", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
async def mark_attendance(
    attendance: AttendanceCreate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    data = attendance.model_dump(mode="json")
    data["created_by"] = current_user.id

    # Upsert: guard+date+shift is unique
    result = supabase.table("attendance").upsert(data, on_conflict="guard_id,date,shift").execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to mark attendance")
    return result.data[0]


@router.post("/bulk")
async def bulk_mark_attendance(
    bulk: AttendanceBulkCreate,
    current_user: CurrentUser = Depends(require_operations),
):
    """Mark attendance for multiple guards at once (e.g., entire site for a day)."""
    supabase = get_supabase()
    records = []
    for entry in bulk.entries:
        record = entry.model_dump(mode="json")
        record["created_by"] = current_user.id
        records.append(record)

    result = supabase.table("attendance").upsert(records, on_conflict="guard_id,date,shift").execute()
    return {"message": f"{len(result.data)} attendance records saved", "count": len(result.data)}


@router.post("/upload-excel")
async def upload_attendance_excel(
    site_id: str,
    file: UploadFile = File(...),
    current_user: CurrentUser = Depends(require_operations),
):
    """
    Bulk upload attendance via Excel.
    Expected columns: Employee Code | Date (YYYY-MM-DD) | Shift | Status | OT Hours
    """
    if not file.filename.endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="Only Excel files (.xlsx, .xls) are supported")

    contents = await file.read()
    wb = openpyxl.load_workbook(io.BytesIO(contents))
    ws = wb.active

    supabase = get_supabase()

    # Build employee_code -> guard_id map
    guards_res = supabase.table("guards").select("id, employee_code").execute()
    code_to_id = {g["employee_code"]: g["id"] for g in guards_res.data}

    records = []
    errors = []
    valid_statuses = ["present", "absent", "half_day", "weekly_off", "holiday", "overtime"]
    valid_shifts = ["day", "night", "rotating"]

    for row_idx, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        if not row or not row[0]:
            continue
        emp_code, att_date, shift, att_status, ot_hours = (list(row) + [None] * 5)[:5]

        if emp_code not in code_to_id:
            errors.append(f"Row {row_idx}: Unknown employee code '{emp_code}'")
            continue

        shift = (shift or "day").lower()
        att_status = (att_status or "present").lower().replace(" ", "_")

        if shift not in valid_shifts:
            errors.append(f"Row {row_idx}: Invalid shift '{shift}'")
            continue
        if att_status not in valid_statuses:
            errors.append(f"Row {row_idx}: Invalid status '{att_status}'")
            continue

        date_str = att_date.strftime("%Y-%m-%d") if hasattr(att_date, "strftime") else str(att_date)

        records.append({
            "guard_id": code_to_id[emp_code],
            "site_id": site_id,
            "date": date_str,
            "shift": shift,
            "status": att_status,
            "ot_hours": float(ot_hours) if ot_hours else 0,
            "created_by": current_user.id,
        })

    if records:
        supabase.table("attendance").upsert(records, on_conflict="guard_id,date,shift").execute()

    return {
        "message": f"{len(records)} records processed",
        "success_count": len(records),
        "error_count": len(errors),
        "errors": errors[:50],  # limit errors shown
    }


# ------------------------------------------------------------
# Monthly attendance (one record per guard per month)
# NOTE: declared before /{attendance_id} routes so "/monthly"
# is not captured as an attendance id.
# ------------------------------------------------------------
@router.get("/monthly")
async def list_monthly_attendance(
    month: Optional[str] = None,  # YYYY-MM
    guard_id: Optional[str] = None,
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("monthly_attendance").select(
        "*, guards(full_name, employee_code)"
    )
    if month:
        query = query.eq("month", f"{month}-01")
    if guard_id:
        query = query.eq("guard_id", guard_id)
    query = query.order("month", desc=True)
    result = query.execute()
    return {"items": result.data}


@router.post("/monthly")
async def save_monthly_attendance(
    bulk: MonthlyAttendanceBulk,
    current_user: CurrentUser = Depends(require_operations),
):
    """Bulk create/update monthly attendance for a month (upsert per guard)."""
    supabase = get_supabase()
    month_date = f"{bulk.month}-01"
    records = []
    for entry in bulk.entries:
        record = entry.model_dump(mode="json")
        record["month"] = month_date
        record["created_by"] = current_user.id
        records.append(record)

    if not records:
        return {"message": "No records to save", "count": 0}

    result = supabase.table("monthly_attendance").upsert(
        records, on_conflict="guard_id,month"
    ).execute()
    return {"message": f"{len(result.data)} monthly records saved", "count": len(result.data)}


@router.put("/monthly/{record_id}")
async def update_monthly_attendance(
    record_id: str,
    payload: MonthlyAttendanceUpdate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    data = {k: v for k, v in payload.model_dump(mode="json").items() if v is not None}
    result = supabase.table("monthly_attendance").update(data).eq("id", record_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Monthly attendance record not found")
    return result.data[0]


@router.delete("/monthly/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_monthly_attendance(
    record_id: str,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    supabase.table("monthly_attendance").delete().eq("id", record_id).execute()


@router.put("/{attendance_id}", response_model=AttendanceResponse)
async def update_attendance(
    attendance_id: str,
    attendance: AttendanceUpdate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    data = {k: v for k, v in attendance.model_dump(mode="json").items() if v is not None}
    result = supabase.table("attendance").update(data).eq("id", attendance_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    return result.data[0]


@router.delete("/{attendance_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendance(
    attendance_id: str,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    supabase.table("attendance").delete().eq("id", attendance_id).execute()


@router.get("/site-daily-summary")
async def site_daily_summary(
    site_id: str,
    date_filter: str = Query(..., alias="date"),
    current_user: CurrentUser = Depends(get_current_user),
):
    """Daily attendance roll-up for a site (present/absent counts vs required)."""
    supabase = get_supabase()
    result = supabase.table("attendance").select("status").eq("site_id", site_id).eq("date", date_filter).execute()

    summary = {"present": 0, "absent": 0, "half_day": 0, "weekly_off": 0, "holiday": 0, "overtime": 0}
    for row in result.data:
        s = row["status"]
        if s in summary:
            summary[s] += 1

    site = supabase.table("sites").select("guards_required").eq("id", site_id).single().execute()
    required = site.data["guards_required"] if site.data else 0

    return {"site_id": site_id, "date": date_filter, "required": required, **summary}


# ------------------------------------------------------------
# Weekly attendance (one record per guard per week per month)
# Weeks are fixed blocks: 1-7, 8-14, 15-21, 22-28, 29-end
# ------------------------------------------------------------
@router.get("/weekly")
async def list_weekly_attendance(
    month: str = Query(...),  # YYYY-MM
    week: Optional[int] = Query(None, ge=1, le=5),
    current_user: CurrentUser = Depends(get_current_user),
):
    """List weekly attendance for a month (optionally filtered by week)."""
    supabase = get_supabase()
    month_date = f"{month}-01"
    query = supabase.table("weekly_attendance").select(
        "*, guards(full_name, employee_code)"
    ).eq("month", month_date).is_("deleted_at", "null")
    if week:
        query = query.eq("week_number", week)
    query = query.order("week_number").order("guard_id")
    result = query.execute()
    return {"items": result.data}


async def _sync_weekly_to_monthly(supabase, month_date: str, current_user_id: str):
    """Aggregate all weekly_attendance for a month into monthly_attendance (upsert)."""
    # Sum weekly records per guard for the month
    weekly = supabase.table("weekly_attendance").select(
        "guard_id, total_working_days, present_days, absent_days, ot_hours"
    ).eq("month", month_date).is_("deleted_at", "null").execute()

    by_guard: dict = {}
    for w in (weekly.data or []):
        gid = w["guard_id"]
        agg = by_guard.setdefault(gid, {
            "total_working_days": 0.0,
            "present_days": 0.0,
            "absent_days": 0.0,
            "ot_hours": 0.0,
        })
        agg["total_working_days"] += float(w.get("total_working_days") or 0)
        agg["present_days"] += float(w.get("present_days") or 0)
        agg["absent_days"] += float(w.get("absent_days") or 0)
        agg["ot_hours"] += float(w.get("ot_hours") or 0)

    if not by_guard:
        return 0

    records = []
    for gid, agg in by_guard.items():
        # Skip guards with no present days at all
        if agg["present_days"] <= 0:
            continue
        records.append({
            "guard_id": gid,
            "month": month_date,
            "total_working_days": round(agg["total_working_days"], 1),
            "present_days": round(agg["present_days"], 1),
            "absent_days": round(agg["absent_days"], 1),
            "ot_hours": round(agg["ot_hours"], 2),
            "created_by": current_user_id,
        })

    if records:
        supabase.table("monthly_attendance").upsert(
            records, on_conflict="guard_id,month"
        ).execute()

    return len(records)


@router.post("/weekly")
async def save_weekly_attendance(
    bulk: WeeklyAttendanceBulk,
    current_user: CurrentUser = Depends(require_operations),
):
    """Bulk save weekly attendance for a month+week (upsert per guard), then auto-sync to monthly."""
    supabase = get_supabase()
    month_date = f"{bulk.month}-01"
    records = []
    for entry in bulk.entries:
        records.append({
            "guard_id": entry.guard_id,
            "month": month_date,
            "week_number": bulk.week_number,
            "total_working_days": entry.total_working_days,
            "present_days": entry.present_days,
            "absent_days": entry.absent_days,
            "ot_hours": entry.ot_hours,
            "remarks": entry.remarks,
            "created_by": current_user.id,
        })

    if not records:
        return {"message": "No records to save", "count": 0}

    # Upsert weekly records
    supabase.table("weekly_attendance").upsert(
        records, on_conflict="guard_id,month,week_number"
    ).execute()

    # Auto-sync weekly totals into monthly attendance
    synced = await _sync_weekly_to_monthly(supabase, month_date, current_user.id)

    return {
        "message": f"{len(records)} weekly record(s) saved",
        "count": len(records),
        "monthly_synced": synced,
    }


@router.post("/weekly/sync")
async def sync_weekly_to_monthly(
    month: str = Query(...),  # YYYY-MM
    current_user: CurrentUser = Depends(require_operations),
):
    """Manually aggregate all weeks of a month into monthly attendance."""
    supabase = get_supabase()
    month_date = f"{month}-01"
    synced = await _sync_weekly_to_monthly(supabase, month_date, current_user.id)
    return {"message": f"Monthly attendance synced for {synced} guard(s)", "synced": synced}
