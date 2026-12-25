from datetime import UTC, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, Loan, Repayment
from app.schemas.dashboard import DashboardSummary
from app.security.dependencies import require_staff

# 🔒 Staff only
router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
    dependencies=[Depends(require_staff)],
)

CENT = Decimal("0.01")


def to_money(value) -> Decimal:
    # SQL sums can come back as numbers or text, so turn them into an exact 2-decimal amount
    return Decimal(str(value)).quantize(CENT)


def count_loans(db: Session, status: str) -> int:
    # SELECT COUNT(*) FROM loans WHERE status = ...
    return db.scalar(select(func.count(Loan.id)).where(Loan.status == status))


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(db: Session = Depends(get_db)):
    # ===== What needs doing =====
    kyc_pending = db.scalar(
        select(func.count(Borrower.id)).where(Borrower.kyc_status == "pending")
    )

    # ===== Outstanding balance =====
    # (everything owed on active loans) − (everything already paid on active loans)
    owed_on_active = db.scalar(
        select(func.coalesce(func.sum(Loan.total_repayable), 0)).where(Loan.status == "active")
    )
    paid_on_active = db.scalar(
        select(func.coalesce(func.sum(Repayment.amount), 0))
        .join(Loan, Repayment.loan_id == Loan.id)  # link each payment to its loan
        .where(Loan.status == "active")
    )

    # ===== Total paid out (active + closed loans were all disbursed) =====
    disbursed_total = db.scalar(
        select(func.coalesce(func.sum(Loan.principal), 0)).where(
            Loan.status.in_(("active", "closed"))
        )
    )

    # ===== Collected this month =====
    # Midnight on the 1st of the current month (in UTC)
    month_start = datetime.now(UTC).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    collected_this_month = db.scalar(
        select(func.coalesce(func.sum(Repayment.amount), 0)).where(
            Repayment.paid_at >= month_start
        )
    )

    return DashboardSummary(
        kyc_pending=kyc_pending,
        loans_pending=count_loans(db, "pending"),
        loans_approved=count_loans(db, "approved"),
        loans_active=count_loans(db, "active"),
        outstanding_balance=to_money(owed_on_active) - to_money(paid_on_active),
        disbursed_total=to_money(disbursed_total),
        collected_this_month=to_money(collected_this_month),
    )