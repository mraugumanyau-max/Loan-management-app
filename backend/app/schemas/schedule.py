from datetime import date
from decimal import Decimal

from pydantic import BaseModel


# One monthly installment
class Installment(BaseModel):
    number: int
    due_date: date
    amount_due: Decimal
    amount_paid: Decimal
    outstanding: Decimal
    late_fee: Decimal  # fee charged on this installment (0 if none)
    late_fee_outstanding: Decimal  # how much of that fee is still unpaid
    status: str  # "paid", "upcoming", "grace" or "overdue"


# A loan's full schedule plus summary numbers
class LoanSchedule(BaseModel):
    loan_id: int
    status: str
    grace_days: int
    late_fee_percent: Decimal  # this loan's rate (0 for old loans)
    installments: list[Installment]
    total_repayable: Decimal  # principal + interest
    total_late_fees: Decimal  # all fees ever charged
    late_fees_outstanding: Decimal
    total_owed: Decimal  # total_repayable + total_late_fees
    total_paid: Decimal
    balance: Decimal  # total_owed − total_paid
    arrears: Decimal  # past-due installments + unpaid fees
    is_overdue: bool
    days_past_due: int
    next_due_date: date | None
    next_due_amount: Decimal | None


# One row in the staff "overdue loans" list
class OverdueLoan(BaseModel):
    loan_id: int
    borrower_id: int
    borrower_name: str
    phone: str
    arrears: Decimal
    late_fees: Decimal  # unpaid fees (already included in arrears)
    days_past_due: int
    balance: Decimal
    next_due_date: date | None