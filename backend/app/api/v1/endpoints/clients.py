from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime

from app.core.auth import get_current_user, require_operations, CurrentUser
from app.core.database import get_supabase
from app.schemas.clients import ClientCreate, ClientUpdate, ClientResponse

router = APIRouter()


@router.get("/")
async def list_clients(
    company_id: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("clients").select("*, companies(name)", count="exact").is_("deleted_at", "null")
    if company_id:
        query = query.eq("company_id", company_id)
    if status:
        query = query.eq("status", status)
    if search:
        query = query.or_(f"name.ilike.%{search}%,contact_person.ilike.%{search}%")
    query = query.order("name")
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=ClientResponse, status_code=status.HTTP_201_CREATED)
async def create_client(
    client: ClientCreate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()

    # Generate client code
    count_res = supabase.table("clients").select("id", count="exact").execute()
    client_code = f"CLT{str((count_res.count or 0) + 1).zfill(4)}"

    data = client.model_dump(mode="json")
    data["client_code"] = client_code

    result = supabase.table("clients").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create client")
    return result.data[0]


@router.get("/{client_id}", response_model=ClientResponse)
async def get_client(
    client_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("clients").select("*, companies(name), sites(*)").eq("id", client_id).is_("deleted_at", "null").single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Client not found")
    return result.data


@router.put("/{client_id}", response_model=ClientResponse)
async def update_client(
    client_id: str,
    client: ClientUpdate,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    data = {k: v for k, v in client.model_dump(mode="json").items() if v is not None}
    result = supabase.table("clients").update(data).eq("id", client_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Client not found")
    return result.data[0]


@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_client(
    client_id: str,
    current_user: CurrentUser = Depends(require_operations),
):
    supabase = get_supabase()
    supabase.table("clients").update({
        "deleted_at": datetime.utcnow().isoformat(),
        "status": "inactive",
    }).eq("id", client_id).execute()
