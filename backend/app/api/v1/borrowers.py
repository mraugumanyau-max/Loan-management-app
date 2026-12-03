from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, Loan, User
from app.schemas.borrower import BorrowerRead, BorrowerUpdate, KycDecision
from app.security.dependencies import require_admin, require_staff

# 🔒 STAFF only. There is NO create route here:
# borrowers are created only through POST /auth/register.
router = APIRouter(
    prefix="/borrowers",
    tags=["Borrowers"],
    dependencies=[Depends(require_staff)],
)

# If any of these change, the borrower's identity must be checked again
IDENTITY_FIELDS = ("first_name", "surname", "national_id")


def get_borrower_or_404(db: Session, borrower_id: int) -> Borrower:
    borrower = db.get(Borrower, borrower_id)
    if borrower is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Borrower not found",
        )
    return borrower


def ensure_national_id_is_free(db: Session, national_id: str) -> None:
    existing = db.scalar(select(Borrower).where(Borrower.national_id == national_id))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A borrower with this national ID already exists",
        )


def ensure_email_is_free(db: Session, email: str) -> None:
    # The email is also a login username, so check BOTH tables
    taken = db.scalar(select(Borrower).where(Borrower.email == email)) or db.scalar(
        select(User).where(User.username == email)
    )
    if taken:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email is already in use",
        )


@router.get("", response_model=list[BorrowerRead])
def list_borrowers(
    # e.g. ?kyc_status=pending  → the list of borrowers waiting to be checked
    kyc_status: Literal["pending", "verified", "rejected"] | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = select(Borrower).order_by(Borrower.id)
    if kyc_status:
        query = query.where(Borrower.kyc_status == kyc_status)
    return db.scalars(query.offset(skip).limit(limit)).all()


@router.get("/{borrower_id}", response_model=BorrowerRead)
def get_borrower(borrower_id: int, db: Session = Depends(get_db)):
    return get_borrower_or_404(db, borrower_id)


@router.patch("/{borrower_id}", response_model=BorrowerRead)
def update_borrower(
    borrower_id: int, data: BorrowerUpdate, db: Session = Depends(get_db)
):
    borrower = get_borrower_or_404(db, borrower_id)
    changes = data.model_dump(exclude_unset=True)

    new_national_id = changes.get("national_id")
    if new_national_id and new_national_id != borrower.national_id:
        ensure_national_id_is_free(db, new_national_id)

    new_email = changes.get("email")
    if new_email and new_email != borrower.email:
        ensure_email_is_free(db, new_email)

    # Did a name or national ID actually change? (Check BEFORE applying changes)
    identity_changed = any(
        field in changes and changes[field] != getattr(borrower, field)
        for field in IDENTITY_FIELDS
    )

    for field, value in changes.items():
        setattr(borrower, field, value)

    # Changed identity details must be checked again
    if identity_changed:
        borrower.kyc_status = "pending"
        borrower.kyc_decided_by_id = None
        borrower.kyc_decided_at = None
        borrower.kyc_rejection_reason = None

    # Keep the login account in step: the email IS the username
    account = db.get(User, borrower.user_id)
    account.username = borrower.email
    account.full_name = f"{borrower.first_name} {borrower.surname}"

    db.commit()
    db.refresh(borrower)
    return borrower


# Any staff member (officer or admin) can verify or reject KYC
@router.post("/{borrower_id}/kyc", response_model=BorrowerRead)
def decide_kyc(
    borrower_id: int,
    data: KycDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    borrower = get_borrower_or_404(db, borrower_id)

    borrower.kyc_status = data.decision
    borrower.kyc_decided_by_id = current_user.id  # who made the decision
    borrower.kyc_decided_at = datetime.now(UTC)  # and when
    borrower.kyc_rejection_reason = data.reason if data.decision == "rejected" else None

    db.commit()
    db.refresh(borrower)
    return borrower


# 🔒 Only admins can delete borrowers, and never one who has loans
@router.delete("/{borrower_id}", dependencies=[Depends(require_admin)])
def delete_borrower(borrower_id: int, db: Session = Depends(get_db)):
    borrower = get_borrower_or_404(db, borrower_id)

    has_loans = db.scalar(select(Loan.id).where(Loan.borrower_id == borrower.id))
    if has_loans:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This borrower has loans and cannot be deleted",
        )

    account = db.get(User, borrower.user_id)

    # Delete the borrower first (it points to the account), then the account.
    # One commit: both go together, or neither.
    db.delete(borrower)
    if account:
        db.delete(account)
    db.commit()
    return {"message": f"Borrower {borrower_id} deleted successfully"}