from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime

from app.core.auth import get_current_user, require_operations, CurrentUser
from app.core.database import get_supabase
from app.schemas.sites import SiteCreate, SiteUpdate, SiteResponse

router = APIRouter()


@router.get("/")
async def list_sites(
    client_id: Optional[str] = None,
    status: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("sites").select("*, clients(name, company_id)", count="exact").is_("deleted_at", "null")
    if client_id:
        query = query.eq("client_id", client_id)
    if status:
        query = query.eq("status", status)
    query = query.order("name")
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=SiteResponse, status_code=status.HTTP_201_CREATED)
async def create_site(
    site: SiteCreate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    count_res = supabase.table("sites").select("id", count="exact").execute()
    site_code = f"SITE{str((count_res.count or 0) + 1).zfill(4)}"

    data = site.model_dump(mode="json")
    data["site_code"] = site_code

    result = supabase.table("sites").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create site")
    return result.data[0]


@router.get("/{site_id}", response_model=SiteResponse)
async def get_site(
    site_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("sites").select("*, clients(name), deployments(*, guards(full_name, employee_code))").eq("id", site_id).is_("deleted_at", "null").single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Site not found")
    return result.data


@router.put("/{site_id}", response_model=SiteResponse)
async def update_site(
    site_id: str,
    site: SiteUpdate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    data = {k: v for k, v in site.model_dump(mode="json").items() if v is not None}
    result = supabase.table("sites").update(data).eq("id", site_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Site not found")
    return result.data[0]


@router.delete("/{site_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_site(
    site_id: str,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    supabase.table("sites").update({
        "deleted_at": datetime.utcnow().isoformat(),
        "status": "inactive",
    }).eq("id", site_id).execute()


@router.get("/{site_id}/vacancy")
async def site_vacancy(
    site_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Check open vacancies at a site (required vs deployed)."""
    supabase = get_supabase()
    site = supabase.table("sites").select("guards_required").eq("id", site_id).single().execute()
    if not site.data:
        raise HTTPException(status_code=404, detail="Site not found")

    deployed = supabase.table("deployments").select("id", count="exact").eq("site_id", site_id).eq("is_active", True).is_("deleted_at", "null").execute().count or 0

    required = site.data["guards_required"]
    return {
        "site_id": site_id,
        "required": required,
        "deployed": deployed,
        "vacancy": max(required - deployed, 0),
    }
