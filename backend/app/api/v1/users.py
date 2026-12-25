from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas.user import UserCreate, UserRead, UserStatusUpdate
from app.security.dependencies import STAFF_ROLES, require_admin
from app.security.passwords import hash_password

# 🔒 Every route in this file is ADMIN ONLY
router = APIRouter(
    prefix="/users",
    tags=["Users (staff)"],
    dependencies=[Depends(require_admin)],
)


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(data: UserCreate, db: Session = Depends(get_db)):
    taken = db.scalar(select(User).where(User.username == data.username))
    if taken:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This username is already taken",
        )

    user = User(
        full_name=data.full_name,
        username=data.username,
        password_hash=hash_password(data.password),  # never store the real password
        role=data.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


# CHANGED: staff accounts only. Borrower accounts are managed through /borrowers.
@router.get("", response_model=list[UserRead])
def list_users(db: Session = Depends(get_db)):
    return db.scalars(
        select(User).where(User.role.in_(STAFF_ROLES)).order_by(User.id)
    ).all()


# NEW: disable or enable a staff account
@router.patch("/{user_id}/status", response_model=UserRead)
def set_user_status(
    user_id: int,
    data: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.get(User, user_id)

    # Only staff accounts can be changed here (not borrowers)
    if user is None or user.role not in STAFF_ROLES:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staff member not found",
        )

    # An admin can't lock themselves out
    if user.id == current_user.id and not data.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot disable your own account",
        )

    user.is_active = data.is_active
    db.commit()
    db.refresh(user)
    return user