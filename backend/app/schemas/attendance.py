from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
from enum import Enum


class ShiftType(str, Enum):
    day = "day"
    night = "night"
    rotating = "rotating"


class AttendanceStatus(str, Enum):
    present = "present"
    absent = "absent"
    half_day = "half_day"
    weekly_off = "weekly_off"
    holiday = "holiday"
    overtime = "overtime"


class AttendanceBase(BaseModel):
    guard_id: str
    site_id: str
    date: date
    shift: ShiftType = ShiftType.day
    status: AttendanceStatus = AttendanceStatus.present
    ot_hours: float = 0
    remarks: Optional[str] = None


class AttendanceCreate(AttendanceBase):
    pass


class AttendanceUpdate(BaseModel):
    shift: Optional[ShiftType] = None
    status: Optional[AttendanceStatus] = None
    ot_hours: Optional[float] = None
    remarks: Optional[str] = None


class AttendanceBulkCreate(BaseModel):
    entries: List[AttendanceCreate]


class AttendanceResponse(AttendanceBase):
    id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
