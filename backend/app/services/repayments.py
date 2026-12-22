from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Loan, Repayment

CENT = Decimal("0.01")


def get_total_paid(db: Session, loan_id: int) -> Decimal:
    # SELECT COALESCE(SUM(amount), 0) FROM repayments WHERE loan_id = ...
    # COALESCE turns "no payments yet" (NULL) into 0
    total = db.scalar(
        select(func.coalesce(func.sum(Repayment.amount), 0)).where(
            Repayment.loan_id == loan_id
        )
    )
    return Decimal(str(total)).quantize(CENT)


def get_loan_balance(db: Session, loan: Loan) -> dict:
    total_paid = get_total_paid(db, loan.id)
    payments_made = db.scalar(
        select(func.count(Repayment.id)).where(Repayment.loan_id == loan.id)
    )
    return {
        "loan_id": loan.id,
        "status": loan.status,
        "total_repayable": loan.total_repayable,
        "total_paid": total_paid,
        "balance": loan.total_repayable - total_paid,
        "payments_made": payments_made,
    }


def record_repayment(
    db: Session,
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
            detail=f"Payments can only be recorded on active loans. This loan is {loan.status}.",
        )

    # 2. The same receipt / transaction can't be recorded twice
    reference = reference.strip()
    already_used = db.scalar(select(Repayment.id).where(Repayment.reference == reference))
    if already_used:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A payment with this reference has already been recorded",
        )

    # 3. No overpaying
    balance = loan.total_repayable - get_total_paid(db, loan.id)
    if amount > balance:
        raise HTTPException(
            status_code=422,
            detail=f"Payment of {amount} is more than the outstanding balance of {balance}",
        )

    # 4. Save the payment
    repayment = Repayment(
        loan_id=loan.id,
        amount=amount,
        method=method,
        reference=reference,
        received_by_id=received_by_id,
    )
    db.add(repayment)

    # 5. Fully paid? Close the loan, in the SAME commit as the payment
    if amount == balance:
        loan.status = "closed"

    db.commit()
    db.refresh(repayment)
    return repayment