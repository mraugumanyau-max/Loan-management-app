from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# One borrower = one row. Borrowers are ONLY created through sign-up.
class Borrower(Base):
    __tablename__ = "borrowers"

    id: Mapped[int] = mapped_column(primary_key=True)

    first_name: Mapped[str] = mapped_column(String(50))
    surname: Mapped[str] = mapped_column(String(50))
    national_id: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    phone: Mapped[str] = mapped_column(String(20))
    email: Mapped[str] = mapped_column(String(255), unique=True)
    address: Mapped[str] = mapped_column(String(255))
    employer: Mapped[str] = mapped_column(String(100))

    # REQUIRED now: every borrower signs up, so every borrower has a login
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)

    # KYC ("Know Your Customer"): "pending", "verified" or "rejected"
    kyc_status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    kyc_decided_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    kyc_decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    kyc_rejection_reason: Mapped[str | None] = mapped_column(String(255))

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )