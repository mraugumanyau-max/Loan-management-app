import hashlib
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.models import AuthEvent, PasswordResetToken, User
from app.security.passwords import hash_password

RESET_TOKEN_LIFETIME = timedelta(minutes=30)

# Rate limits (per hour)
RESET_WINDOW = timedelta(hours=1)
MAX_REQUESTS_PER_EMAIL = 3
MAX_REQUESTS_PER_IP = 5

ACTION = "password_reset_request"

INVALID_LINK = "This reset link is invalid or has expired. Please request a new one."


def _now() -> datetime:
    """The current time in UTC, without time zone info (how this table stores times)."""
    return datetime.now(UTC).replace(tzinfo=None)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _count_requests(db: Session, *, email: str | None = None, ip: str | None = None) -> int:
    query = select(func.count(AuthEvent.id)).where(
        AuthEvent.action == ACTION,
        AuthEvent.created_at >= _now() - RESET_WINDOW,
    )
    if email is not None:
        query = query.where(AuthEvent.username == email)
    if ip is not None:
        query = query.where(AuthEvent.ip_address == ip)
    return db.scalar(query)


def request_password_reset(db: Session, email: str, ip: str | None) -> str | None:
    """Create a reset link if a borrower account exists. Returns the link, or None.

    The caller must answer the SAME way in both cases.
    """
    # 1. Rate limits (applied whether or not the account exists)
    if _count_requests(db, email=email) >= MAX_REQUESTS_PER_EMAIL or (
        ip and _count_requests(db, ip=ip) >= MAX_REQUESTS_PER_IP
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many reset requests. Please try again in an hour.",
        )

    db.add(AuthEvent(action=ACTION, username=email, ip_address=ip, success=True, created_at=_now()))

    # 2. Only active borrower accounts (staff passwords are reset by an admin)
    user = db.scalar(select(User).where(User.username == email, User.role == "borrower"))
    if user is None or not user.is_active:
        db.commit()
        return None

    # 3. Cancel any older links that haven't been used
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=_now())
    )

    # 4. A new random token: send it, store only its hash
    token = secrets.token_urlsafe(32)
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=_hash(token),
            expires_at=_now() + RESET_TOKEN_LIFETIME,
        )
    )
    db.commit()

    return f"{settings.frontend_url}/reset-password?token={token}"


def reset_password(db: Session, token: str, new_password: str) -> None:
    record = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == _hash(token)))
    if record is None or record.used_at is not None or record.expires_at < _now():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVALID_LINK)

    user = db.get(User, record.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=INVALID_LINK)

    user.password_hash = hash_password(new_password)

    # This link is now used, and any other open links are cancelled
    db.execute(
        update(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None))
        .values(used_at=_now())
    )
    db.commit()