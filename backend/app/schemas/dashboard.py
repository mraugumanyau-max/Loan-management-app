from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


# The numbers on the staff dashboard
class DashboardSummary(BaseModel):
    # Tasks waiting for staff
    kyc_pending: int
    loans_pending: int
    loans_approved: int
    loans_active: int
    loans_overdue: int  # active loans that are overdue

    # Money
    outstanding_balance: Decimal  # still owed on active loans, incl. unpaid late fees
    overdue_arrears: Decimal  # how much overdue borrowers are behind by
    late_fees_outstanding: Decimal  # unpaid late fees on active loans
    disbursed_total: Decimal
    collected_today: Decimal
    collected_this_month: Decimal


# One row in "Recent repayments"
class RecentRepayment(BaseModel):
    id: int
    loan_id: int
    borrower_id: int
    borrower_name: str
    amount: Decimal
    method: str
    reference: str
    paid_at: datetime