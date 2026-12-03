from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, User
from app.schemas.auth import BorrowerRegister, Token
from app.schemas.borrower import BorrowerRead
from app.schemas.user import UserRead
from app.security.dependencies import get_current_user
from app.security.passwords import hash_password, verify_password
from app.security.tokens import create_access_token

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=Token)
def login(
    # Staff type their username here; borrowers type their email
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    username = form_data.username.strip().lower()
    user = db.scalar(select(User).where(User.username == username))

    # Same message whether the username or the password is wrong
    if user is None or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is disabled",
        )

    return Token(access_token=create_access_token(user.id, user.role))


# PUBLIC: no login needed, this is how borrowers create an account
@router.post(
    "/register", response_model=BorrowerRead, status_code=status.HTTP_201_CREATED
)
def register(data: BorrowerRegister, db: Session = Depends(get_db)):
    # 1. The email must not already be used, as a login or by a borrower record
    email_taken = db.scalar(
        select(User).where(User.username == data.email)
    ) or db.scalar(select(Borrower).where(Borrower.email == data.email))
    if email_taken:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email is already registered",
        )

    # 2. The national ID must not already be used.
    # If an officer already captured this person, they should visit a branch
    # so staff can link their account properly.
    if db.scalar(select(Borrower).where(Borrower.national_id == data.national_id)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This national ID is already registered. Please visit a branch.",
        )

    # 3. Create the login account. The role is ALWAYS "borrower".
    user = User(
        full_name=f"{data.first_name} {data.surname}",
        username=data.email,
        password_hash=hash_password(data.password),
        role="borrower",
    )
    db.add(user)
    db.flush()  # sends the user to the database so user.id exists (not saved yet)

    # 4. Create the borrower record, linked to the account
    borrower = Borrower(
        first_name=data.first_name,
        surname=data.surname,
        national_id=data.national_id,
        phone=data.phone,
        email=data.email,
        address=data.address,
        employer=data.employer,
        user_id=user.id,
    )
    db.add(borrower)

    # 5. Save BOTH together. If anything failed above, neither is saved.
    db.commit()
    db.refresh(borrower)
    return borrower


@router.get("/me", response_model=UserRead)
def read_me(current_user: User = Depends(get_current_user)):
    return current_user