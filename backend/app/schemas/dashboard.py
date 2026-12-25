from decimal import Decimal

from pydantic import BaseModel


# Everything the staff dashboard shows, in one reply
class DashboardSummary(BaseModel):
    # What needs doing
    kyc_pending: int
    loans_pending: int
    loans_approved: int  # approved, waiting to be paid out
    loans_active: int

    # Money
    outstanding_balance: Decimal  # still owed on active loans
    disbursed_total: Decimal  # principal of every loan ever paid out
    collected_this_month: Decimal  # repayments since the 1st of this month