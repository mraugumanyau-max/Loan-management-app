from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Borrower, User
from app.schemas.profile import MyProfileUpdate
from app.security.passwords import verify_password

# Borrowers can only change their own details BEFORE they are verified
EDITABLE_KYC_STATUSES = ("pending", "rejected")

FIELDS = ("first_name", "surname", "national_id", "phone", "email", "address", "employer")


def update_my_profile(db: Session, borrower: Borrower, data: MyProfileUpdate) -> Borrower:
    # 1. Verified details are locked
    if borrower.kyc_status not in EDITABLE_KYC_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Your details have been verified, so they can no longer be changed online. "
                "Please visit our office with your national ID to update them."
            ),
        )

    # 2. Keep only fields that were sent AND are really different
    sent = data.model_dump(exclude_unset=True)
    changes = {}
    for field in FIELDS:
        value = sent.get(field)
        if value is None:
            continue
        current = getattr(borrower, field) or ""
        if field == "email":
            different = value != current.lower()
        else:
            different = value != current
        if different:
            changes[field] = value

    if not changes:
        return borrower  # nothing to do

    user = db.get(User, borrower.user_id)

    # 3. Changing the email (the login name) needs the current password
    if "email" in changes:
        if not data.current_password or not verify_password(data.current_password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Please enter your correct current password to change your email.",
            )
        email_taken = db.scalar(
            select(Borrower.id).where(Borrower.email == changes["email"], Borrower.id != borrower.id)
        ) or db.scalar(
            select(User.id).where(User.username == changes["email"], User.id != user.id)
        )
        if email_taken:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This email is already used by another account.",
            )

    # 4. National IDs must be unique
    if "national_id" in changes:
        id_taken = db.scalar(
            select(Borrower.id).where(
                Borrower.national_id == changes["national_id"], Borrower.id != borrower.id
            )
        )
        if id_taken:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This national ID is already registered to another account.",
            )

    # 5. Apply the changes
    for field, value in changes.items():
        setattr(borrower, field, value)

    # Keep the login account in step: email = username, and the display name
    if "email" in changes:
        user.username = borrower.email
    user.full_name = f"{borrower.first_name} {borrower.surname}"

    # 6. Rejected? Fixing the details sends them back for checking
    if borrower.kyc_status == "rejected":
        borrower.kyc_status = "pending"
        borrower.kyc_rejection_reason = None
        borrower.kyc_decided_by_id = None
        borrower.kyc_decided_at = None

    try:
        db.commit()
    except IntegrityError:
        # Someone else took the email or ID at the same moment
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email or national ID is already used by another account.",
        )
    db.refresh(borrower)
    return borrower