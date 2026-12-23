from datetime import UTC, datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utc_now():
    return datetime.now(UTC)


# One row per login or sign-up attempt.
# Used to block attackers, and as a record admins can look at later.
class AuthEvent(Base):
    __tablename__ = "auth_events"

    id: Mapped[int] = mapped_column(primary_key=True)

    # "login" or "register"
    action: Mapped[str] = mapped_column(String(20), index=True)

    # The username that was typed (it may not even exist)
    username: Mapped[str | None] = mapped_column(String(255), index=True)

    # 45 characters fits the longest IPv6 address
    ip_address: Mapped[str] = mapped_column(String(45), index=True)

    success: Mapped[bool] = mapped_column()

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, index=True
    )