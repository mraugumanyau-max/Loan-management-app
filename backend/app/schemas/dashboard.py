from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel


# Everything the staff dashboard shows in its summary
class DashboardSummary(BaseModel):
    # What needs doing
    kyc_pending: int
    loans_pending: int
    loans_approved: int  # approved, waiting to be paid out
    loans_active: int

    # Money
    outstanding_balance: Decimal  # still owed on active loans
    disbursed_total: Decimal  # principal of every loan ever paid out
    collected_today: Decimal  # NEW: repayments since midnight (business time)
    collected_this_month: Decimal  # repayments since the 1st of this month


# NEW: one recent payment, with the borrower's name, for the dashboard list
class RecentRepayment(BaseModel):
    id: int
    loan_id: int
    borrower_id: int
    borrower_name: str
    amount: Decimal
    method: str
    reference: str
    paid_at: datetime