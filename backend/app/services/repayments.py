from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Loan, Repayment
from app.schemas.repayment import LoanBalance
from app.services.schedule import build_schedule, is_paid_out, load_payments
from app.utils.business_time import today_local

ZERO = Decimal("0.00")


def get_total_paid(db: Session, loan_id: int) -> Decimal:
    total = db.scalar(
        select(func.coalesce(func.sum(Repayment.amount), 0)).where(Repayment.loan_id == loan_id)
    )
    return Decimal(str(total)).quantize(Decimal("0.01"))


def get_loan_balance(db: Session, loan: Loan) -> LoanBalance:
    """What the borrower owes now, INCLUDING late fees."""
    total_paid = get_total_paid(db, loan.id)
    payments_made = db.scalar(
        select(func.count(Repayment.id)).where(Repayment.loan_id == loan.id)
    )

    late_fees = ZERO
    if is_paid_out(loan):
        schedule = build_schedule(loan, load_payments(db, loan.id), today_local())
        late_fees = schedule.total_late_fees

    total_owed = loan.total_repayable + late_fees
    return LoanBalance(
        loan_id=loan.id,
        status=loan.status,
        total_repayable=loan.total_repayable,
        late_fees=late_fees,
        total_owed=total_owed,
        total_paid=total_paid,
        balance=total_owed - total_paid,
        payments_made=payments_made,
    )

def record_repayment(
    db: Session,
    *,
    loan: Loan,
    amount: Decimal,
    method: str,
    reference: str,
    received_by_id: int,
) -> Repayment:
    # 1. Only active loans take payments
    if loan.status != "active":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Payments can only be recorded on active loans (this loan is {loan.status}).",
        )

    # 2. A receipt number can only be used once
    if db.scalar(select(Repayment.id).where(Repayment.reference == reference)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A payment with this reference already exists.",
        )

    # 3. No paying more than is owed (installments + late fees)
    balance = get_loan_balance(db, loan).balance
    if amount > balance:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"This payment is more than the balance (${balance}).",
        )

    payment = Repayment(
        loan_id=loan.id,
        amount=amount,
        method=method,
        reference=reference,
        received_by_id=received_by_id,
    )
    db.add(payment)

    # 4. Fully paid? Close the loan in the SAME commit
    if amount == balance:
        loan.status = "closed"

    try:
        db.commit()
    except IntegrityError:
        # Two staff saved the same receipt number at the same moment
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A payment with this reference already exists.",
        )
    db.refresh(payment)
    return payment