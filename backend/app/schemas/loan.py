from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class LoanCreate(BaseModel):
    borrower_id: int
    loan_product_id: int
    principal: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


class MyLoanApplication(BaseModel):
    loan_product_id: int
    principal: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


class LoanRejection(BaseModel):
    reason: str = Field(min_length=3, max_length=255)


class LoanDisbursement(BaseModel):
    method: Literal["cash", "ecocash", "bank"]
    reference: str = Field(min_length=3, max_length=100)


# What we SEND BACK for one loan. Every field must also exist in models/loan.py
class LoanRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    borrower_id: int
    loan_product_id: int
    principal: Decimal
    monthly_interest_rate: Decimal
    term_months: int
    interest_amount: Decimal
    total_repayable: Decimal
    monthly_installment: Decimal
    status: str
    created_by_id: int
    decided_by_id: int | None
    decided_at: datetime | None
    rejection_reason: str | None
    disbursed_by_id: int | None
    disbursed_at: datetime | None
    disbursement_method: str | None
    disbursement_reference: str | None
    created_at: datetime


# NEW: a loan in a list = everything in LoanRead, PLUS the borrower's name
class LoanListItem(LoanRead):
    borrower_name: str


# NEW: one page of loans, plus how many match in total
class LoanPage(BaseModel):
    items: list[LoanListItem]
    total_count: int