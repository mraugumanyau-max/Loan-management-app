from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.agreements import require_agreement_accepted
from app.models import Borrower, Loan, User
from app.schemas.loan import (
    LoanCreate,
    LoanDisbursement,
    LoanListItem,
    LoanPage,
    LoanRead,
    LoanRejection,
)
from app.security.dependencies import require_admin, require_staff
from app.services.loan_applications import create_loan_application, find_open_loan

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


# CHANGED: returns { items, total_count }, newest first, with each borrower's name
@router.get("", response_model=LoanPage)
def list_loans(
    status_filter: LoanStatus | None = Query(default=None, alias="status"),
    borrower_id: int | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    filters = []
    if status_filter:
        filters.append(Loan.status == status_filter)
    if borrower_id:
        filters.append(Loan.borrower_id == borrower_id)

    total_count = db.scalar(select(func.count(Loan.id)).where(*filters))

    # Each loan + its borrower's name, in ONE query (a join)
    rows = db.execute(
        select(Loan, Borrower.first_name, Borrower.surname)
        .join(Borrower, Loan.borrower_id == Borrower.id)
        .where(*filters)
        .order_by(Loan.id.desc())  # newest first
        .offset(skip)
        .limit(limit)
    ).all()

    items = [
        # Everything from LoanRead, plus borrower_name
        LoanListItem(
            **LoanRead.model_validate(loan).model_dump(),
            borrower_name=f"{first_name} {surname}",
        )
        for loan, first_name, surname in rows
    ]

    return LoanPage(items=items, total_count=total_count)


@router.get("/{loan_id}", response_model=LoanRead)
def get_loan(loan_id: int, db: Session = Depends(get_db)):
    return get_loan_or_404(db, loan_id)


@router.post("/{loan_id}/approve", response_model=LoanRead)
def approve_loan(
    loan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    loan = get_loan_or_404(db, loan_id)
    ensure_status(loan, "pending", "approved")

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

    other_loan = find_open_loan(db, loan.borrower_id, exclude_loan_id=loan.id)
    if other_loan and other_loan.status in ("approved", "active"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"The borrower already has another {other_loan.status} loan "
                f"(Loan #{other_loan.id}). It must be fully repaid first."
            ),
        )

    loan.status = "approved"
    loan.decided_by_id = current_user.id
    loan.decided_at = datetime.now(UTC)

    db.commit()
    db.refresh(loan)
    return loan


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


@router.post("/{loan_id}/disburse", response_model=LoanRead)
def disburse_loan(
    loan_id: int,
    data: LoanDisbursement,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    loan = get_loan_or_404(db, loan_id)
    require_agreement_accepted(db, loan)
    ensure_status(loan, "approved", "disbursed")

    if loan.decided_by_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You approved this loan, so someone else must disburse it",
        )

    reference = data.reference.strip()
    already_used = db.scalar(select(Loan).where(Loan.disbursement_reference == reference))
    if already_used:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"This pay-out reference has already been used (Loan #{already_used.id})",
        )

    loan.status = "active"
    loan.disbursed_by_id = current_user.id
    loan.disbursed_at = datetime.now(UTC)
    loan.disbursement_method = data.method
    loan.disbursement_reference = reference

    db.commit()
    db.refresh(loan)
    return loan