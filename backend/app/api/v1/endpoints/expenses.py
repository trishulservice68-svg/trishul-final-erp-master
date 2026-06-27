from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import Optional
from datetime import datetime

from app.core.auth import get_current_user, require_accounts, CurrentUser
from app.core.database import get_supabase
from app.schemas.expenses import ExpenseCreate, ExpenseUpdate, ExpenseResponse

router = APIRouter()


@router.get("/")
async def list_expenses(
    company_id: Optional[str] = None,
    category: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("expenses").select(
        "*, companies(name)",
        count="exact"
    ).is_("deleted_at", "null")
    if company_id:
        query = query.eq("company_id", company_id)
    if category:
        query = query.eq("category", category)
    if date_from:
        query = query.gte("date", date_from)
    if date_to:
        query = query.lte("date", date_to)
    query = query.order("date", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)
    result = query.execute()
    return {"items": result.data, "total": result.count, "page": page, "page_size": page_size}


@router.post("/", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
async def create_expense(
    expense: ExpenseCreate,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    data = expense.model_dump(mode="json")
    data["approved_by"] = current_user.id
    result = supabase.table("expenses").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create expense")
    return result.data[0]


@router.put("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(
    expense_id: str,
    expense: ExpenseUpdate,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    data = {k: v for k, v in expense.model_dump(mode="json").items() if v is not None}
    result = supabase.table("expenses").update(data).eq("id", expense_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Expense not found")
    return result.data[0]


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_expense(
    expense_id: str,
    current_user: CurrentUser = Depends(require_accounts),
):
    supabase = get_supabase()
    supabase.table("expenses").update({"deleted_at": datetime.utcnow().isoformat()}).eq("id", expense_id).execute()


@router.get("/summary-by-category")
async def expense_summary_by_category(
    company_id: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    current_user: CurrentUser = Depends(get_current_user),
):
    supabase = get_supabase()
    query = supabase.table("expenses").select("category, amount").is_("deleted_at", "null")
    if company_id:
        query = query.eq("company_id", company_id)
    if date_from:
        query = query.gte("date", date_from)
    if date_to:
        query = query.lte("date", date_to)
    result = query.execute()

    summary = {}
    for r in result.data:
        cat = r["category"]
        summary[cat] = summary.get(cat, 0) + float(r["amount"])

    return summary
