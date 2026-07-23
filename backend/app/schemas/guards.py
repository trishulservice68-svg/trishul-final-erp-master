from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
from enum import Enum


class EntityStatus(str, Enum):
    active = "active"
    inactive = "inactive"


class GuardBase(BaseModel):
    full_name: str
    mobile: str
    aadhaar_number: Optional[str] = None
    pan_number: Optional[str] = None
    date_of_birth: Optional[date] = None
    joining_date: date
    basic_salary: float = 0
    hra: float = 0
    allowance: float = 0
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    account_holder_name: Optional[str] = None
    uan_number: Optional[str] = None
    esic_number: Optional[str] = None
    address: Optional[str] = None
    current_address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_mobile: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    status: EntityStatus = EntityStatus.active
    notes: Optional[str] = None


class GuardCreate(GuardBase):
    pass


class GuardUpdate(BaseModel):
    full_name: Optional[str] = None
    mobile: Optional[str] = None
    aadhaar_number: Optional[str] = None
    pan_number: Optional[str] = None
    date_of_birth: Optional[date] = None
    joining_date: Optional[date] = None
    basic_salary: Optional[float] = None
    hra: Optional[float] = None
    allowance: Optional[float] = None
    bank_name: Optional[str] = None
    account_number: Optional[str] = None
    ifsc_code: Optional[str] = None
    account_holder_name: Optional[str] = None
    uan_number: Optional[str] = None
    esic_number: Optional[str] = None
    address: Optional[str] = None
    current_address: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_mobile: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    status: Optional[EntityStatus] = None
    notes: Optional[str] = None


class GuardResponse(GuardBase):
    id: str
    employee_code: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class GuardListResponse(BaseModel):
    items: List[GuardResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
