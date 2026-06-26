from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from enum import Enum


class BillingCycle(str, Enum):
    monthly = "monthly"
    bimonthly = "bimonthly"
    quarterly = "quarterly"


class EntityStatus(str, Enum):
    active = "active"
    inactive = "inactive"


class ClientBase(BaseModel):
    name: str
    contact_person: Optional[str] = None
    mobile: Optional[str] = None
    email: Optional[str] = None
    billing_address: Optional[str] = None
    billing_city: Optional[str] = None
    billing_state: Optional[str] = None
    billing_pincode: Optional[str] = None
    gst_number: Optional[str] = None
    company_id: str
    contract_start_date: Optional[date] = None
    contract_end_date: Optional[date] = None
    billing_cycle: BillingCycle = BillingCycle.monthly
    payment_terms_days: int = 30
    status: EntityStatus = EntityStatus.active
    notes: Optional[str] = None


class ClientCreate(ClientBase):
    pass


class ClientUpdate(BaseModel):
    name: Optional[str] = None
    contact_person: Optional[str] = None
    mobile: Optional[str] = None
    email: Optional[str] = None
    billing_address: Optional[str] = None
    billing_city: Optional[str] = None
    billing_state: Optional[str] = None
    billing_pincode: Optional[str] = None
    gst_number: Optional[str] = None
    company_id: Optional[str] = None
    contract_start_date: Optional[date] = None
    contract_end_date: Optional[date] = None
    billing_cycle: Optional[BillingCycle] = None
    payment_terms_days: Optional[int] = None
    status: Optional[EntityStatus] = None
    notes: Optional[str] = None


class ClientResponse(ClientBase):
    id: str
    client_code: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
