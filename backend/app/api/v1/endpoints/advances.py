from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime

from app.core.auth import get_current_user, require_hr, CurrentUser
from app.core.database import get_supabase
from app.schemas.advances import AdvanceCreate, AdvanceUpdate, AdvanceResponse

router = APIRouter()


@router.get("/")
async def list_advances(
    guard_id: Optional[str] = None,
    is_fully_recovered: Optional[bool] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("advances").select(
        "*, guards(full_name, employee_code)",
        count="exact"
    ).is_("deleted_at", "null")
    if guard_id:
        query = query.eq("guard_id", guard_id)
    if is_fully_recovered is not None:
        query = query.eq("is_fully_recovered", is_fully_recovered)
    query = query.order("date", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=AdvanceResponse, status_code=status.HTTP_201_CREATED)
async def create_advance(
    advance: AdvanceCreate,
    current_user: CurrentUser = Depends(require_hr),
):
    """Record a salary advance (Kharchi). Automatically calculates monthly recovery."""
    supabase = get_supabase()
    data = advance.model_dump(mode="json")
    data["approved_by"] = current_user.id

    if data.get("recovery_method") == "installment" and data.get("recovery_installments", 1) > 0:
        data["recovery_per_month"] = round(data["amount"] / data["recovery_installments"], 2)
    else:
        data["recovery_per_month"] = data["amount"]  # lump sum

    result = supabase.table("advances").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create advance")
    return result.data[0]


@router.get("/{advance_id}", response_model=AdvanceResponse)
async def get_advance(
    advance_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("advances").select("*, guards(full_name, employee_code), advance_recoveries(*)").eq("id", advance_id).single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Advance not found")
    return result.data


@router.put("/{advance_id}", response_model=AdvanceResponse)
async def update_advance(
    advance_id: str,
    advance: AdvanceUpdate,
    current_user: CurrentUser = Depends(require_hr),
):
    supabase = get_supabase()
    data = {k: v for k, v in advance.model_dump(mode="json").items() if v is not None}
    result = supabase.table("advances").update(data).eq("id", advance_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Advance not found")
    return result.data[0]


@router.delete("/{advance_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_advance(
    advance_id: str,
    current_user: CurrentUser = Depends(require_hr),
):
    supabase = get_supabase()
    supabase.table("advances").update({"deleted_at": datetime.utcnow().isoformat()}).eq("id", advance_id).execute()


@router.get("/guard/{guard_id}/outstanding")
async def guard_outstanding_advances(
    guard_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Total outstanding advance balance for a guard."""
    supabase = get_supabase()
    result = supabase.table("advances").select("balance_outstanding").eq("guard_id", guard_id).eq("is_fully_recovered", False).is_("deleted_at", "null").execute()
    total = sum(float(r.get("balance_outstanding") or 0) for r in result.data)
    return {"guard_id": guard_id, "total_outstanding": total, "count": len(result.data)}
