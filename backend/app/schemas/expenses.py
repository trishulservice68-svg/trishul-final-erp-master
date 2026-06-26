from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from enum import Enum


class ExpenseCategory(str, Enum):
    fuel = "fuel"
    office = "office"
    uniform_purchase = "uniform_purchase"
    recruitment = "recruitment"
    miscellaneous = "miscellaneous"


class PaymentMode(str, Enum):
    cash = "cash"
    cheque = "cheque"
    neft = "neft"
    rtgs = "rtgs"
    upi = "upi"
    imps = "imps"


class ExpenseBase(BaseModel):
    company_id: str
    category: ExpenseCategory
    amount: float
    date: date
    description: Optional[str] = None
    vendor_name: Optional[str] = None
    invoice_reference: Optional[str] = None
    payment_mode: Optional[PaymentMode] = None


class ExpenseCreate(ExpenseBase):
    pass


class ExpenseUpdate(BaseModel):
    category: Optional[ExpenseCategory] = None
    amount: Optional[float] = None
    date: Optional[date] = None
    description: Optional[str] = None
    vendor_name: Optional[str] = None
    invoice_reference: Optional[str] = None
    payment_mode: Optional[PaymentMode] = None


class ExpenseResponse(ExpenseBase):
    id: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
