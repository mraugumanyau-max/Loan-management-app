from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, Loan, User
from app.schemas.borrower import BorrowerPage, BorrowerRead, BorrowerUpdate, KycDecision
from app.security.dependencies import require_admin, require_staff

# 🔒 STAFF only. Borrowers are created only through POST /auth/register.
router = APIRouter(
    prefix="/borrowers",
    tags=["Borrowers"],
    dependencies=[Depends(require_staff)],
)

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
    taken = db.scalar(select(Borrower).where(Borrower.email == email)) or db.scalar(
        select(User).where(User.username == email)
    )
    if taken:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email is already in use",
        )


# CHANGED: returns { items, total_count }, and can search
@router.get("", response_model=BorrowerPage)
def list_borrowers(
    kyc_status: Literal["pending", "verified", "rejected"] | None = Query(default=None),
    # e.g. ?search=rutendo  or  ?search=63-1234
    search: str | None = Query(default=None, max_length=100),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    filters = []

    if kyc_status:
        filters.append(Borrower.kyc_status == kyc_status)

    if search and search.strip():
        # "%rutendo%" = contains "rutendo" anywhere. ilike = ignore capital letters.
        term = f"%{search.strip()}%"
        filters.append(
            or_(  # match ANY of these
                Borrower.first_name.ilike(term),
                Borrower.surname.ilike(term),
                (Borrower.first_name + " " + Borrower.surname).ilike(term),  # "Rutendo Mhlanga"
                Borrower.national_id.ilike(term),
                Borrower.phone.ilike(term),
                Borrower.email.ilike(term),
            )
        )

    # How many match in TOTAL (on all pages)
    total_count = db.scalar(select(func.count(Borrower.id)).where(*filters))

    # This page only
    rows = db.scalars(
        select(Borrower).where(*filters).order_by(Borrower.id).offset(skip).limit(limit)
    ).all()

    return BorrowerPage(
        items=[BorrowerRead.model_validate(b) for b in rows],
        total_count=total_count,
    )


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

    identity_changed = any(
        field in changes and changes[field] != getattr(borrower, field)
        for field in IDENTITY_FIELDS
    )

    for field, value in changes.items():
        setattr(borrower, field, value)

    if identity_changed:
        borrower.kyc_status = "pending"
        borrower.kyc_decided_by_id = None
        borrower.kyc_decided_at = None
        borrower.kyc_rejection_reason = None

    account = db.get(User, borrower.user_id)
    account.username = borrower.email
    account.full_name = f"{borrower.first_name} {borrower.surname}"

    db.commit()
    db.refresh(borrower)
    return borrower


@router.post("/{borrower_id}/kyc", response_model=BorrowerRead)
def decide_kyc(
    borrower_id: int,
    data: KycDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    borrower = get_borrower_or_404(db, borrower_id)

    borrower.kyc_status = data.decision
    borrower.kyc_decided_by_id = current_user.id
    borrower.kyc_decided_at = datetime.now(UTC)
    borrower.kyc_rejection_reason = data.reason if data.decision == "rejected" else None

    db.commit()
    db.refresh(borrower)
    return borrower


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
    db.delete(borrower)
    if account:
        db.delete(account)
    db.commit()
    return {"message": f"Borrower {borrower_id} deleted successfully"}