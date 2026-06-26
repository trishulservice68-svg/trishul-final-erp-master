from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from enum import Enum


class ShiftType(str, Enum):
    day = "day"
    night = "night"
    rotating = "rotating"


class DeploymentBase(BaseModel):
    guard_id: str
    site_id: str
    shift: ShiftType = ShiftType.day
    start_date: date
    end_date: Optional[date] = None
    replacement_guard_id: Optional[str] = None
    is_active: bool = True
    notes: Optional[str] = None


class DeploymentCreate(DeploymentBase):
    pass


class DeploymentUpdate(BaseModel):
    shift: Optional[ShiftType] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    replacement_guard_id: Optional[str] = None
    is_active: Optional[bool] = None
    notes: Optional[str] = None


class DeploymentResponse(DeploymentBase):
    id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
