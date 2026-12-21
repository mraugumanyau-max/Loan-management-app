from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, Loan, User
from app.schemas.loan import LoanCreate, LoanDisbursement, LoanRead, LoanRejection
from app.security.dependencies import require_admin, require_staff
from app.services.loan_applications import create_loan_application

# 🔒 Staff only
router = APIRouter(
    prefix="/loans",
    tags=["Loans"],
    dependencies=[Depends(require_staff)],
)

LoanStatus = Literal["pending", "approved", "rejected", "active", "closed"]


def get_loan_or_404(db: Session, loan_id: int) -> Loan:
    loan = db.get(Loan, loan_id)
    if loan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Loan not found",
        )
    return loan


# The state machine check: is the loan at the right stage for this action?
def ensure_status(loan: Loan, expected: str, action: str) -> None:
    if loan.status != expected:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only {expected} loans can be {action}. This loan is {loan.status}.",
        )


@router.post("", response_model=LoanRead, status_code=status.HTTP_201_CREATED)
def create_loan(
    data: LoanCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    borrower = db.get(Borrower, data.borrower_id)
    if borrower is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Borrower not found"
        )

    return create_loan_application(
        db,
        borrower=borrower,
        loan_product_id=data.loan_product_id,
        principal=data.principal,
        created_by_id=current_user.id,
    )


@router.get("", response_model=list[LoanRead])
def list_loans(
    status_filter: LoanStatus | None = Query(default=None, alias="status"),
    borrower_id: int | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = select(Loan).order_by(Loan.id)
    if status_filter:
        query = query.where(Loan.status == status_filter)
    if borrower_id:
        query = query.where(Loan.borrower_id == borrower_id)
    return db.scalars(query.offset(skip).limit(limit)).all()


@router.get("/{loan_id}", response_model=LoanRead)
def get_loan(loan_id: int, db: Session = Depends(get_db)):
    return get_loan_or_404(db, loan_id)


# 🔒 Admin only: pending → approved
@router.post("/{loan_id}/approve", response_model=LoanRead)
def approve_loan(
    loan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    loan = get_loan_or_404(db, loan_id)
    ensure_status(loan, "pending", "approved")

    # Separation of duties: nobody approves their own application
    if loan.created_by_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot approve a loan you captured yourself",
        )

    borrower = db.get(Borrower, loan.borrower_id)
    if borrower.kyc_status != "verified":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The borrower is no longer KYC verified",
        )

    loan.status = "approved"
    loan.decided_by_id = current_user.id
    loan.decided_at = datetime.now(UTC)

    db.commit()
    db.refresh(loan)
    return loan


# 🔒 Admin only: pending → rejected (a reason is required)
@router.post("/{loan_id}/reject", response_model=LoanRead)
def reject_loan(
    loan_id: int,
    data: LoanRejection,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    loan = get_loan_or_404(db, loan_id)
    ensure_status(loan, "pending", "rejected")

    loan.status = "rejected"
    loan.rejection_reason = data.reason
    loan.decided_by_id = current_user.id
    loan.decided_at = datetime.now(UTC)

    db.commit()
    db.refresh(loan)
    return loan


# 🔒 CHANGED: any STAFF member can disburse (e.g. the officer at the cash counter),
# but never the same person who approved the loan.
# Click this only AFTER the money is actually in the borrower's hands.
@router.post("/{loan_id}/disburse", response_model=LoanRead)
def disburse_loan(
    loan_id: int,
    data: LoanDisbursement,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    loan = get_loan_or_404(db, loan_id)
    ensure_status(loan, "approved", "disbursed")

    # Separation of duties: the approver can't also hand out the money
    if loan.decided_by_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You approved this loan, so someone else must disburse it",
        )

    loan.status = "active"
    loan.disbursed_by_id = current_user.id
    loan.disbursed_at = datetime.now(UTC)
    loan.disbursement_method = data.method
    loan.disbursement_reference = data.reference.strip()

    db.commit()
    db.refresh(loan)
    return loan