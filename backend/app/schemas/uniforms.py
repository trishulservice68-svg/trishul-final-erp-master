from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from enum import Enum


class UniformItem(str, Enum):
    shirt = "shirt"
    pant = "pant"
    shoes = "shoes"
    belt = "belt"
    cap = "cap"
    id_card = "id_card"


class UniformBase(BaseModel):
    guard_id: str
    item: UniformItem
    quantity: int = 1
    cost_per_unit: float
    issue_date: date
    deduction_amount: float = 0
    deduction_months: int = 1
    notes: Optional[str] = None


class UniformCreate(UniformBase):
    pass


class UniformUpdate(BaseModel):
    quantity: Optional[int] = None
    cost_per_unit: Optional[float] = None
    deduction_amount: Optional[float] = None
    deduction_months: Optional[int] = None
    notes: Optional[str] = None


class UniformResponse(UniformBase):
    id: str
    total_cost: float = 0
    total_deducted: float = 0
    balance_deduction: float = 0
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
