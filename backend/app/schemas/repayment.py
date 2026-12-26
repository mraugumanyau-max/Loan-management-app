from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# What STAFF send to record a payment (loan_id comes from the URL)
class RepaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    method: Literal["cash", "ecocash", "bank"]
    reference: str = Field(min_length=3, max_length=100)


# One payment, as we send it back
class RepaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    loan_id: int
    amount: Decimal
    method: str
    reference: str
    received_by_id: int
    paid_at: datetime


# A loan's money summary
class LoanBalance(BaseModel):
    loan_id: int
    status: str
    total_repayable: Decimal  # principal + interest
    late_fees: Decimal  # late fees charged so far
    total_owed: Decimal  # total_repayable + late_fees
    total_paid: Decimal
    balance: Decimal  # still to pay
    payments_made: int  # how many payments have been recorded

# One payment plus the borrower's name (for the all-repayments list)
class RepaymentWithBorrower(BaseModel):
    id: int
    loan_id: int
    borrower_id: int
    borrower_name: str
    amount: Decimal
    method: str
    reference: str
    received_by_id: int
    paid_at: datetime


# One page of results, plus totals for EVERYTHING that matches the filters
class RepaymentPage(BaseModel):
    items: list[RepaymentWithBorrower]
    total_count: int
    total_amount: Decimal