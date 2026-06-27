from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime, date

from app.core.auth import get_current_user, require_operations, CurrentUser
from app.core.database import get_supabase
from app.schemas.deployments import DeploymentCreate, DeploymentUpdate, DeploymentResponse

router = APIRouter()


@router.get("/")
async def list_deployments(
    site_id: Optional[str] = None,
    guard_id: Optional[str] = None,
    is_active: Optional[bool] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("deployments").select(
        "*, guards(full_name, employee_code), sites(name, client_id)",
        count="exact"
    ).is_("deleted_at", "null")
    if site_id:
        query = query.eq("site_id", site_id)
    if guard_id:
        query = query.eq("guard_id", guard_id)
    if is_active is not None:
        query = query.eq("is_active", is_active)
    query = query.order("start_date", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=DeploymentResponse, status_code=status.HTTP_201_CREATED)
async def create_deployment(
    deployment: DeploymentCreate,
    current_user: CurrentUser = Depends(require_operations),
):
    """Deploy a guard to a site. Automatically deactivates any prior active deployment for this guard."""
    supabase = get_supabase()

    # Deactivate existing active deployment for this guard (guard can only be at one site at a time)
    supabase.table("deployments").update({
        "is_active": False,
        "end_date": date.today().isoformat(),
    }).eq("guard_id", deployment.guard_id).eq("is_active", True).execute()

    result = supabase.table("deployments").insert(deployment.model_dump(mode="json")).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create deployment")
    return result.data[0]


@router.put("/{deployment_id}", response_model=DeploymentResponse)
async def update_deployment(
    deployment_id: str,
    deployment: DeploymentUpdate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    data = {k: v for k, v in deployment.model_dump(mode="json").items() if v is not None}
    result = supabase.table("deployments").update(data).eq("id", deployment_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Deployment not found")
    return result.data[0]


@router.post("/{deployment_id}/end")
async def end_deployment(
    deployment_id: str,
    replacement_guard_id: Optional[str] = None,
    current_user: CurrentUser = Depends(require_operations),
):
    """End an active deployment, optionally specifying a replacement guard."""
    supabase = get_supabase()
    update_data = {
        "is_active": False,
        "end_date": date.today().isoformat(),
    }
    if replacement_guard_id:
        update_data["replacement_guard_id"] = replacement_guard_id

    result = supabase.table("deployments").update(update_data).eq("id", deployment_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Deployment not found")

    # If replacement provided, create new deployment
    if replacement_guard_id:
        old_deployment = result.data[0]
        new_deployment = {
            "guard_id": replacement_guard_id,
            "site_id": old_deployment["site_id"],
            "shift": old_deployment["shift"],
            "start_date": date.today().isoformat(),
            "is_active": True,
        }
        supabase.table("deployments").insert(new_deployment).execute()

    return result.data[0]


@router.delete("/{deployment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_deployment(
    deployment_id: str,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    supabase.table("deployments").update({
        "deleted_at": datetime.utcnow().isoformat(),
    }).eq("id", deployment_id).execute()
