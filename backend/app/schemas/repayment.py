from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# What STAFF send to record a payment.
# No loan_id here: it comes from the URL (/loans/{loan_id}/repayments)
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
    total_repayable: Decimal
    total_paid: Decimal
    balance: Decimal
    payments_made: int