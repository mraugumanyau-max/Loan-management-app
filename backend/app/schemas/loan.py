from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# What STAFF send to create a loan application (they choose the borrower)
class LoanCreate(BaseModel):
    borrower_id: int
    loan_product_id: int
    principal: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


# What a BORROWER sends to apply for themselves
class MyLoanApplication(BaseModel):
    loan_product_id: int
    principal: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


# What an admin sends to reject a loan
class LoanRejection(BaseModel):
    reason: str = Field(min_length=3, max_length=255)


# NEW: what staff send when handing over the money
class LoanDisbursement(BaseModel):
    # Only these 3 exact values are allowed
    method: Literal["cash", "ecocash", "bank"]
    # Cash → the receipt number written for the borrower
    # EcoCash / bank → the transaction ID from the confirmation message
    reference: str = Field(min_length=3, max_length=100)


# What we SEND BACK. Every field here must also exist in models/loan.py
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
    disbursement_method: str | None  # NEW
    disbursement_reference: str | None  # NEW
    created_at: datetime