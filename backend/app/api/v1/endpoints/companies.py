from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime

from app.core.auth import get_current_user, require_admin, CurrentUser
from app.core.database import get_supabase
from app.schemas.companies import CompanyCreate, CompanyUpdate, CompanyResponse

router = APIRouter()


@router.get("/")
async def list_companies(
    status: Optional[str] = None,
    company_type: Optional[str] = None,
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("companies").select("*").is_("deleted_at", "null")
    if status:
        query = query.eq("status", status)
    if company_type:
        query = query.eq("company_type", company_type)
    query = query.order("name")
    result = query.execute()
    return result.data


@router.post("/", response_model=CompanyResponse, status_code=status.HTTP_201_CREATED)
async def create_company(
    company: CompanyCreate,
    current_user: CurrentUser = Depends(require_admin),
):
    supabase = get_supabase()
    result = supabase.table("companies").insert(company.model_dump(mode="json")).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create company")
    return result.data[0]


@router.get("/{company_id}", response_model=CompanyResponse)
async def get_company(
    company_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    result = supabase.table("companies").select("*").eq("id", company_id).is_("deleted_at", "null").single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Company not found")
    return result.data


@router.put("/{company_id}", response_model=CompanyResponse)
async def update_company(
    company_id: str,
    company: CompanyUpdate,
    current_user: CurrentUser = Depends(require_admin),
):
    supabase = get_supabase()
    data = {k: v for k, v in company.model_dump(mode="json").items() if v is not None}
    result = supabase.table("companies").update(data).eq("id", company_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Company not found")
    return result.data[0]


@router.delete("/{company_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_company(
    company_id: str,
    current_user: CurrentUser = Depends(require_admin),
):
    supabase = get_supabase()
    supabase.table("companies").update({
        "deleted_at": datetime.utcnow().isoformat(),
        "status": "inactive",
    }).eq("id", company_id).execute()


@router.get("/{company_id}/summary")
async def company_summary(
    company_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Quick stats for a single company - client count, guard count, revenue."""
    supabase = get_supabase()

    clients_count = supabase.table("clients").select("id", count="exact").eq("company_id", company_id).eq("status", "active").is_("deleted_at", "null").execute().count or 0

    invoices_res = supabase.table("invoices").select("total_amount").eq("company_id", company_id).is_("deleted_at", "null").execute()
    total_billed = sum(float(i.get("total_amount") or 0) for i in invoices_res.data)

    return {
        "company_id": company_id,
        "active_clients": clients_count,
        "total_billed": total_billed,
    }
