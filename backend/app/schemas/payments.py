from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from enum import Enum


class PaymentMode(str, Enum):
    cash = "cash"
    cheque = "cheque"
    neft = "neft"
    rtgs = "rtgs"
    upi = "upi"
    imps = "imps"


class PaymentBase(BaseModel):
    invoice_id: str
    payment_date: date
    amount: float
    payment_mode: PaymentMode
    reference_number: Optional[str] = None
    bank_name: Optional[str] = None
    remarks: Optional[str] = None


class PaymentCreate(PaymentBase):
    pass


class PaymentUpdate(BaseModel):
    payment_date: Optional[date] = None
    amount: Optional[float] = None
    payment_mode: Optional[PaymentMode] = None
    reference_number: Optional[str] = None
    bank_name: Optional[str] = None
    remarks: Optional[str] = None


class PaymentResponse(PaymentBase):
    id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
