from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from enum import Enum


class ShiftType(str, Enum):
    day = "day"
    night = "night"
    rotating = "rotating"


class EntityStatus(str, Enum):
    active = "active"
    inactive = "inactive"


class SiteBase(BaseModel):
    name: str
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    client_id: str
    guards_required: int = 1
    shift_structure: ShiftType = ShiftType.day
    status: EntityStatus = EntityStatus.active
    notes: Optional[str] = None


class SiteCreate(SiteBase):
    pass


class SiteUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    client_id: Optional[str] = None
    guards_required: Optional[int] = None
    shift_structure: Optional[ShiftType] = None
    status: Optional[EntityStatus] = None
    notes: Optional[str] = None


class SiteResponse(SiteBase):
    id: str
    site_code: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
