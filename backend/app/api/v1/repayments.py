from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.v1.loans import get_loan_or_404
from app.database import get_db
from app.models import Borrower, Loan, Repayment, User
from app.schemas.repayment import (
    LoanBalance,
    RepaymentCreate,
    RepaymentPage,
    RepaymentRead,
    RepaymentWithBorrower,
)
from app.schemas.schedule import LoanSchedule, OverdueLoan
from app.security.dependencies import require_staff
from app.services.repayments import get_loan_balance, record_repayment
from app.services.schedule import get_loan_schedule, list_overdue_loans
from app.utils.business_time import month_range_utc

# 🔒 Staff only. No prefix: each route writes its full path.
router = APIRouter(
    tags=["Repayments"],
    dependencies=[Depends(require_staff)],
)

CENT = Decimal("0.01")


@router.post(
    "/loans/{loan_id}/repayments",
    response_model=RepaymentRead,
    status_code=status.HTTP_201_CREATED,
)
def create_repayment(
    loan_id: int,
    data: RepaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    loan = get_loan_or_404(db, loan_id)
    return record_repayment(
        db,
        loan=loan,
        amount=data.amount,
        method=data.method,
        reference=data.reference,
        received_by_id=current_user.id,
    )


@router.get("/loans/{loan_id}/repayments", response_model=list[RepaymentRead])
def list_loan_repayments(loan_id: int, db: Session = Depends(get_db)):
    get_loan_or_404(db, loan_id)
    return db.scalars(
        select(Repayment).where(Repayment.loan_id == loan_id).order_by(Repayment.id)
    ).all()


@router.get("/loans/{loan_id}/balance", response_model=LoanBalance)
def loan_balance(loan_id: int, db: Session = Depends(get_db)):
    loan = get_loan_or_404(db, loan_id)
    return get_loan_balance(db, loan)


# One loan's schedule, late fees and overdue status
@router.get("/loans/{loan_id}/schedule", response_model=LoanSchedule)
def loan_schedule(loan_id: int, db: Session = Depends(get_db)):
    loan = get_loan_or_404(db, loan_id)
    return get_loan_schedule(db, loan)


# Every overdue active loan, most overdue first
# (Not "/loans/overdue": that would clash with "/loans/{loan_id}".)
@router.get("/overdue-loans", response_model=list[OverdueLoan])
def overdue_loans(db: Session = Depends(get_db)):
    return list_overdue_loans(db)


@router.get("/repayments", response_model=RepaymentPage)
def list_repayments(
    month: str | None = Query(default=None, pattern=r"^\d{4}-(0[1-9]|1[0-2])$"),
    method: Literal["cash", "ecocash", "bank"] | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    filters = []
    if month:
        year, month_number = (int(part) for part in month.split("-"))
        start, end = month_range_utc(year, month_number)
        filters.append(Repayment.paid_at >= start)
        filters.append(Repayment.paid_at < end)
    if method:
        filters.append(Repayment.method == method)

    total_count, total_amount = db.execute(
        select(
            func.count(Repayment.id),
            func.coalesce(func.sum(Repayment.amount), 0),
        ).where(*filters)
    ).one()

    rows = db.execute(
        select(Repayment, Borrower.id, Borrower.first_name, Borrower.surname)
        .join(Loan, Repayment.loan_id == Loan.id)
        .join(Borrower, Loan.borrower_id == Borrower.id)
        .where(*filters)
        .order_by(Repayment.paid_at.desc(), Repayment.id.desc())
        .offset(skip)
        .limit(limit)
    ).all()

    items = [
        RepaymentWithBorrower(
            id=payment.id,
            loan_id=payment.loan_id,
            borrower_id=borrower_id,
            borrower_name=f"{first_name} {surname}",
            amount=payment.amount,
            method=payment.method,
            reference=payment.reference,
            received_by_id=payment.received_by_id,
            paid_at=payment.paid_at,
        )
        for payment, borrower_id, first_name, surname in rows
    ]

    return RepaymentPage(
        items=items,
        total_count=total_count,
        total_amount=Decimal(str(total_amount)).quantize(CENT),
    )