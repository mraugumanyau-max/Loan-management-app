import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User

# Reads the token from the "Authorization: Bearer <token>" header.
# tokenUrl tells /docs where to log in (this powers the Authorize button).
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

STAFF_ROLES = {"admin", "officer"}


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        # Checks the signature AND the expiry time
        payload = jwt.decode(
            token, settings.secret_key, algorithms=[settings.algorithm]
        )
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise credentials_error from None

    # Look the user up on EVERY request, so a disabled user is blocked immediately
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise credentials_error

    return user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can do this",
        )
    return current_user


def require_staff(current_user: User = Depends(get_current_user)) -> User:
    # Admins and officers pass; borrowers don't
    if current_user.role not in STAFF_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only staff can do this",
        )
    return current_user


def require_borrower(current_user: User = Depends(get_current_user)) -> User:
    # For borrower-only routes like /me/profile (Part B)
    if current_user.role != "borrower":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only borrowers can do this",
        )
    return current_user