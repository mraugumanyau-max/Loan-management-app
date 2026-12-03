from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas.user import UserCreate, UserRead
from app.security.dependencies import require_admin
from app.security.passwords import hash_password

# 🔒 Every route in this file is ADMIN ONLY
router = APIRouter(
    prefix="/users",
    tags=["Users"],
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

    # response_model=UserRead makes sure the hash is never sent back
    return user


@router.get("", response_model=list[UserRead])
def list_users(db: Session = Depends(get_db)):
    return db.scalars(select(User).order_by(User.id)).all()