from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query, status
from typing import Optional, List
from datetime import date
import uuid

from app.core.auth import get_current_user, require_hr, CurrentUser
from app.core.database import get_supabase
from app.schemas.guards import GuardCreate, GuardUpdate, GuardResponse, GuardListResponse

router = APIRouter()


@router.get("/", response_model=GuardListResponse)
async def list_guards(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[str] = None,
    current_user: CurrentUser = Depends(get_current_user),
):
    """List all guards with pagination, search, and filters."""
    supabase = get_supabase()
    query = supabase.table("guards").select("*", count="exact")

    if status:
        query = query.eq("status", status)
    if search:
        query = query.or_(f"full_name.ilike.%{search}%,employee_code.ilike.%{search}%,mobile.ilike.%{search}%")

    query = query.is_("deleted_at", "null")
    query = query.order("created_at", desc=True)
    query = query.range((page - 1) * page_size, page * page_size - 1)

    result = query.execute()
    return {
        "items": result.data,
        "total": result.count,
        "page": page,
        "page_size": page_size,
        "total_pages": (result.count + page_size - 1) // page_size if result.count else 0,
    }


@router.post("/", response_model=GuardResponse, status_code=status.HTTP_201_CREATED)
async def create_guard(
    guard: GuardCreate,
    current_user: CurrentUser = Depends(require_hr),
):
    """Create a new guard."""
    supabase = get_supabase()

    # Generate employee code
    count_res = supabase.table("guards").select("id", count="exact").execute()
    emp_code = f"TSG{str((count_res.count or 0) + 1).zfill(4)}"

    data = guard.model_dump(mode="json")
    data["employee_code"] = emp_code

    result = supabase.table("guards").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create guard")

    return result.data[0]


@router.get("/{guard_id}", response_model=GuardResponse)
async def get_guard(
    guard_id: str,
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get a guard by ID."""
    supabase = get_supabase()
    result = supabase.table("guards").select("*, guard_documents(*)").eq("id", guard_id).is_("deleted_at", "null").single().execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Guard not found")
    return result.data


@router.put("/{guard_id}", response_model=GuardResponse)
async def update_guard(
    guard_id: str,
    guard: GuardUpdate,
    current_user: CurrentUser = Depends(require_hr),
):
    """Update a guard."""
    supabase = get_supabase()
    data = {k: v for k, v in guard.model_dump(mode="json").items() if v is not None}
    result = supabase.table("guards").update(data).eq("id", guard_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Guard not found")
    return result.data[0]


@router.delete("/{guard_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_guard(
    guard_id: str,
    current_user: CurrentUser = Depends(require_hr),
):
    """Soft delete a guard."""
    from datetime import datetime
    supabase = get_supabase()
    supabase.table("guards").update({"deleted_at": datetime.utcnow().isoformat(), "status": "inactive"}).eq("id", guard_id).execute()


@router.post("/{guard_id}/documents", status_code=status.HTTP_201_CREATED)
async def upload_document(
    guard_id: str,
    doc_type: str,
    file: UploadFile = File(...),
    current_user: CurrentUser = Depends(require_hr),
):
    """Upload a document for a guard to Supabase Storage."""
    supabase = get_supabase()

    # Validate file type
    allowed_types = ["image/jpeg", "image/png", "image/jpg", "application/pdf"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, PDF files are allowed")

    # Upload to Supabase Storage
    file_ext = file.filename.split(".")[-1] if "." in file.filename else "bin"
    storage_path = f"guard-documents/{guard_id}/{doc_type}/{uuid.uuid4()}.{file_ext}"

    contents = await file.read()
    supabase.storage.from_("documents").upload(storage_path, contents, {"content-type": file.content_type})

    # Get public URL
    url = supabase.storage.from_("documents").get_public_url(storage_path)

    # Save record
    doc_record = {
        "guard_id": guard_id,
        "doc_type": doc_type,
        "file_name": file.filename,
        "file_path": storage_path,
        "file_size": len(contents),
        "mime_type": file.content_type,
    }
    result = supabase.table("guard_documents").insert(doc_record).execute()

    return {"message": "Document uploaded", "url": url, "record": result.data[0] if result.data else None}


@router.get("/{guard_id}/attendance-summary")
async def guard_attendance_summary(
    guard_id: str,
    month: str,  # YYYY-MM
    current_user: CurrentUser = Depends(get_current_user),
):
    """Get attendance summary for a guard in a given month."""
    supabase = get_supabase()
    from datetime import datetime
    month_start = f"{month}-01"
    month_end = datetime.strptime(month_start, "%Y-%m-%d").replace(day=28).strftime("%Y-%m-%d")

    result = supabase.table("attendance").select("status").eq("guard_id", guard_id).gte("date", month_start).lte("date", month_end).execute()

    summary = {"present": 0, "absent": 0, "half_day": 0, "weekly_off": 0, "holiday": 0, "overtime": 0}
    for row in result.data:
        s = row["status"]
        if s in summary:
            summary[s] += 1

    return summary
