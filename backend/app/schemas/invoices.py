from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import date, datetime
from enum import Enum


class InvoiceStatus(str, Enum):
    draft = "draft"
    generated = "generated"
    sent = "sent"
    paid = "paid"
    partially_paid = "partially_paid"
    overdue = "overdue"


class InvoiceLineItem(BaseModel):
    description: str
    quantity: float = 0
    unit: str = "G"          # 'G' guards, 'D' days, etc.
    rate: float = 0
    sort_order: Optional[int] = None
    # amount is computed server-side (quantity * rate); accepted but ignored on input
    amount: Optional[float] = None


class InvoiceBase(BaseModel):
    client_id: str
    company_id: str
    billing_month: str                       # "YYYY-MM"
    invoice_number: Optional[str] = None     # blank -> auto-generated
    issued_date: Optional[date] = None
    payment_terms_days: int = 30
    ot_charges: float = 0
    additional_charges: float = 0
    additional_charges_description: Optional[str] = None
    remarks: Optional[str] = None
    notes: Optional[str] = None
    consignee_name: Optional[str] = None
    consignee_address: Optional[str] = None


class InvoiceCreate(InvoiceBase):
    line_items: List[InvoiceLineItem] = Field(default_factory=list)


class InvoiceUpdate(BaseModel):
    client_id: Optional[str] = None
    company_id: Optional[str] = None
    billing_month: Optional[str] = None
    invoice_number: Optional[str] = None
    issued_date: Optional[date] = None
    payment_terms_days: Optional[int] = None
    ot_charges: Optional[float] = None
    additional_charges: Optional[float] = None
    additional_charges_description: Optional[str] = None
    remarks: Optional[str] = None
    notes: Optional[str] = None
    consignee_name: Optional[str] = None
    consignee_address: Optional[str] = None
    status: Optional[InvoiceStatus] = None
    # When provided, the full set of line items REPLACES the existing rows.
    line_items: Optional[List[InvoiceLineItem]] = None


class InvoiceResponse(BaseModel):
    id: str
    invoice_number: str
    client_id: str
    company_id: str
    billing_month: date
    num_guards: int
    rate_per_guard: float
    subtotal: Optional[float] = None
    gst_applicable: bool
    gst_rate: Optional[float] = None
    gst_amount: Optional[float] = None
    total_amount: Optional[float] = None
    status: str
    issued_date: Optional[date] = None
    due_date: Optional[date] = None
    remarks: Optional[str] = None
    notes: Optional[str] = None
    consignee_name: Optional[str] = None
    consignee_address: Optional[str] = None
    created_at: datetime
    line_items: List[InvoiceLineItem] = Field(default_factory=list)

    class Config:
        from_attributes = True
