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


# ------------------------------------------------------------
# Monthly attendance (one record per guard per month)
# ------------------------------------------------------------
class MonthlyAttendanceEntry(BaseModel):
    guard_id: str
    total_working_days: float = 26
    present_days: float = 0
    absent_days: float = 0
    ot_hours: float = 0
    remarks: Optional[str] = None


class MonthlyAttendanceBulk(BaseModel):
    month: str  # "YYYY-MM"
    entries: List[MonthlyAttendanceEntry]


class MonthlyAttendanceUpdate(BaseModel):
    total_working_days: Optional[float] = None
    present_days: Optional[float] = None
    absent_days: Optional[float] = None
    ot_hours: Optional[float] = None
    remarks: Optional[str] = None


# ------------------------------------------------------------
# Weekly attendance (one record per guard per week per month)
# Weeks are fixed blocks: 1-7, 8-14, 15-21, 22-28, 29-end
# ------------------------------------------------------------
class WeeklyAttendanceEntry(BaseModel):
    guard_id: str
    total_working_days: float = 6
    present_days: float = 0
    absent_days: float = 0
    ot_hours: float = 0
    remarks: Optional[str] = None


class WeeklyAttendanceBulk(BaseModel):
    month: str  # "YYYY-MM"
    week_number: int  # 1-5
    entries: List[WeeklyAttendanceEntry]
