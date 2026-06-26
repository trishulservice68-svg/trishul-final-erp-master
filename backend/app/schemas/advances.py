from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from enum import Enum


class RecoveryMethod(str, Enum):
    lump_sum = "lump_sum"
    installment = "installment"


class AdvanceBase(BaseModel):
    guard_id: str
    date: date
    amount: float
    reason: Optional[str] = None
    recovery_method: RecoveryMethod = RecoveryMethod.installment
    recovery_installments: int = 1
    notes: Optional[str] = None


class AdvanceCreate(AdvanceBase):
    pass


class AdvanceUpdate(BaseModel):
    amount: Optional[float] = None
    reason: Optional[str] = None
    recovery_method: Optional[RecoveryMethod] = None
    recovery_installments: Optional[int] = None
    is_fully_recovered: Optional[bool] = None
    notes: Optional[str] = None


class AdvanceResponse(AdvanceBase):
    id: str
    recovery_per_month: Optional[float] = None
    total_recovered: float = 0
    balance_outstanding: float = 0
    is_fully_recovered: bool = False
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
