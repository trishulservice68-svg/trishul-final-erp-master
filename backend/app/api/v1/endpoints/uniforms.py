from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime

from app.core.auth import get_current_user, require_hr, CurrentUser
from app.core.database import get_supabase
from app.schemas.uniforms import UniformCreate, UniformUpdate, UniformResponse

router = APIRouter()


@router.get("/")
async def list_uniform_issuances(
    guard_id: Optional[str] = None,
    item: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("uniform_issuances").select(
        "*, guards(full_name, employee_code)",
        count="exact"
    ).is_("deleted_at", "null")
    if guard_id:
        query = query.eq("guard_id", guard_id)
    if item:
        query = query.eq("item", item)
    query = query.order("issue_date", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=UniformResponse, status_code=status.HTTP_201_CREATED)
async def issue_uniform(
    uniform: UniformCreate,
    current_user: CurrentUser = Depends(require_hr),
):
    """Issue a uniform item to a guard. Deduction automatically impacts payroll."""
    supabase = get_supabase()
    result = supabase.table("uniform_issuances").insert(uniform.model_dump(mode="json")).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to issue uniform")
    return result.data[0]


@router.put("/{issuance_id}", response_model=UniformResponse)
async def update_uniform_issuance(
    issuance_id: str,
    uniform: UniformUpdate,
    current_user: CurrentUser = Depends(require_hr),
):
    supabase = get_supabase()
    data = {k: v for k, v in uniform.model_dump(mode="json").items() if v is not None}
    result = supabase.table("uniform_issuances").update(data).eq("id", issuance_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Uniform issuance not found")
    return result.data[0]


@router.delete("/{issuance_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_uniform_issuance(
    issuance_id: str,
    current_user: CurrentUser = Depends(require_hr),
):
    supabase = get_supabase()
    supabase.table("uniform_issuances").update({"deleted_at": datetime.utcnow().isoformat()}).eq("id", issuance_id).execute()


@router.get("/guard/{guard_id}/summary")
async def guard_uniform_summary(
    guard_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """All uniform items issued to a guard with outstanding deduction balance."""
    supabase = get_supabase()
    result = supabase.table("uniform_issuances").select("*").eq("guard_id", guard_id).is_("deleted_at", "null").execute()
    total_cost = sum(float(r.get("total_cost") or 0) for r in result.data)
    total_balance = sum(float(r.get("balance_deduction") or 0) for r in result.data)
    return {
        "guard_id": guard_id,
        "items": result.data,
        "total_cost": total_cost,
        "total_outstanding_deduction": total_balance,
    }
