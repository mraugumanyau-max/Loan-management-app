from fastapi import APIRouter, Depends, HTTPException, Request, status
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
from app.services.auth_limits import (
    check_login_allowed,
    check_register_allowed,
    record_event,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=Token)
def login(
    request: Request,  # gives us the caller's IP address
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    username = form_data.username.strip().lower()
    ip = request.client.host

    # 🛡️ 1. Is this account or IP blocked right now? (checked BEFORE the password)
    check_login_allowed(db, username, ip)

    user = db.scalar(select(User).where(User.username == username))

    # 2. Wrong username or password → record the failure, then refuse
    if user is None or not verify_password(form_data.password, user.password_hash):
        record_event(db, "login", ip, success=False, username=username)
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

    # 3. Success → record it, and give the token
    record_event(db, "login", ip, success=True, username=username)
    return Token(access_token=create_access_token(user.id, user.role))


@router.post(
    "/register", response_model=BorrowerRead, status_code=status.HTTP_201_CREATED
)
def register(
    data: BorrowerRegister,
    request: Request,
    db: Session = Depends(get_db),
):
    ip = request.client.host

    # 🛡️ Too many sign-ups from this IP? Then record this attempt and carry on.
    check_register_allowed(db, ip)
    record_event(db, "register", ip, success=True, username=data.email)

    # 1. The email must not already be used, as a login or by a borrower record
    email_taken = db.scalar(
        select(User).where(User.username == data.email)
    ) or db.scalar(select(Borrower).where(Borrower.email == data.email))
    if email_taken:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email is already registered",
        )

    # 2. The national ID must not already be used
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
    db.flush()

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

    # 5. Save BOTH together
    db.commit()
    db.refresh(borrower)
    return borrower


@router.get("/me", response_model=UserRead)
def read_me(current_user: User = Depends(get_current_user)):
    return current_user