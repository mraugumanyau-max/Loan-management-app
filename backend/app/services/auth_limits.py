from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import AuthEvent

# ---- The limits. Change them here. ----
MAX_FAILED_LOGINS_PER_ACCOUNT = 5
MAX_FAILED_LOGINS_PER_IP = 20
LOGIN_WINDOW = timedelta(minutes=15)

MAX_REGISTRATIONS_PER_IP = 3
REGISTER_WINDOW = timedelta(minutes=10)


def count_events(db, action, since, username=None, ip=None, success=None):
    # SELECT COUNT(*) FROM auth_events WHERE action = ... AND created_at >= ...
    query = select(func.count(AuthEvent.id)).where(
        AuthEvent.action == action,
        AuthEvent.created_at >= since,
    )
    # Only add the filters we were given
    if username is not None:
        query = query.where(AuthEvent.username == username)
    if ip is not None:
        query = query.where(AuthEvent.ip_address == ip)
    if success is not None:
        query = query.where(AuthEvent.success.is_(success))
    return db.scalar(query)


def record_event(db: Session, action, ip, success, username=None):
    db.add(AuthEvent(action=action, username=username, ip_address=ip, success=success))
    db.commit()


def check_login_allowed(db: Session, username: str, ip: str):
    since = datetime.now(UTC) - LOGIN_WINDOW

    # Too many wrong passwords on THIS ACCOUNT → lock the account
    failed_for_account = count_events(db, "login", since, username=username, success=False)
    if failed_for_account >= MAX_FAILED_LOGINS_PER_ACCOUNT:
        raise HTTPException(
            status_code=429,
            detail=(
                "This account is temporarily locked after too many failed attempts. "
                "Please wait 15 minutes and try again."
            ),
        )

    # Too many wrong passwords from THIS IP, on any accounts → block the IP
    failed_from_ip = count_events(db, "login", since, ip=ip, success=False)
    if failed_from_ip >= MAX_FAILED_LOGINS_PER_IP:
        raise HTTPException(
            status_code=429,
            detail=(
                "Too many failed attempts from this device. "
                "Please wait 15 minutes and try again."
            ),
        )


def check_register_allowed(db: Session, ip: str):
    since = datetime.now(UTC) - REGISTER_WINDOW

    if count_events(db, "register", since, ip=ip) >= MAX_REGISTRATIONS_PER_IP:
        raise HTTPException(
            status_code=429,
            detail="Too many sign-up attempts. Please wait 10 minutes and try again.",
        )