from datetime import UTC, datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, Loan, Repayment
from app.schemas.dashboard import DashboardSummary, RecentRepayment
from app.security.dependencies import require_staff

# 🔒 Staff only
router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboard"],
    dependencies=[Depends(require_staff)],
)

CENT = Decimal("0.01")

# The business's local time zone. "Today" and "this month" start at midnight HERE.
BUSINESS_TIMEZONE = ZoneInfo("Africa/Harare")


def to_money(value) -> Decimal:
    return Decimal(str(value)).quantize(CENT)


def count_loans(db: Session, status: str) -> int:
    return db.scalar(select(func.count(Loan.id)).where(Loan.status == status))


def local_midnight_in_utc(first_of_month: bool = False) -> datetime:
    """Midnight today (or on the 1st of this month) in business time, converted to UTC.

    The database stores times in UTC, so we must compare against a UTC time.
    """
    now_local = datetime.now(BUSINESS_TIMEZONE)
    midnight_local = now_local.replace(hour=0, minute=0, second=0, microsecond=0)
    if first_of_month:
        midnight_local = midnight_local.replace(day=1)
    return midnight_local.astimezone(UTC)


def repayments_since(db: Session, start: datetime) -> Decimal:
    total = db.scalar(
        select(func.coalesce(func.sum(Repayment.amount), 0)).where(Repayment.paid_at >= start)
    )
    return to_money(total)


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(db: Session = Depends(get_db)):
    kyc_pending = db.scalar(
        select(func.count(Borrower.id)).where(Borrower.kyc_status == "pending")
    )

    # Outstanding = (owed on active loans) − (already paid on active loans)
    owed_on_active = db.scalar(
        select(func.coalesce(func.sum(Loan.total_repayable), 0)).where(Loan.status == "active")
    )
    paid_on_active = db.scalar(
        select(func.coalesce(func.sum(Repayment.amount), 0))
        .join(Loan, Repayment.loan_id == Loan.id)
        .where(Loan.status == "active")
    )

    disbursed_total = db.scalar(
        select(func.coalesce(func.sum(Loan.principal), 0)).where(
            Loan.status.in_(("active", "closed"))
        )
    )

    return DashboardSummary(
        kyc_pending=kyc_pending,
        loans_pending=count_loans(db, "pending"),
        loans_approved=count_loans(db, "approved"),
        loans_active=count_loans(db, "active"),
        outstanding_balance=to_money(owed_on_active) - to_money(paid_on_active),
        disbursed_total=to_money(disbursed_total),
        collected_today=repayments_since(db, local_midnight_in_utc()),
        collected_this_month=repayments_since(db, local_midnight_in_utc(first_of_month=True)),
    )


# NEW: the most recent payments, newest first, with the borrower's name
@router.get("/recent-repayments", response_model=list[RecentRepayment])
def recent_repayments(
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
):
    # Each payment → its loan → that loan's borrower (two joins)
    rows = db.execute(
        select(Repayment, Borrower.id, Borrower.first_name, Borrower.surname)
        .join(Loan, Repayment.loan_id == Loan.id)
        .join(Borrower, Loan.borrower_id == Borrower.id)
        .order_by(Repayment.id.desc())
        .limit(limit)
    ).all()

    return [
        RecentRepayment(
            id=payment.id,
            loan_id=payment.loan_id,
            borrower_id=borrower_id,
            borrower_name=f"{first_name} {surname}",
            amount=payment.amount,
            method=payment.method,
            reference=payment.reference,
            paid_at=payment.paid_at,
        )
        for payment, borrower_id, first_name, surname in rows
    ]