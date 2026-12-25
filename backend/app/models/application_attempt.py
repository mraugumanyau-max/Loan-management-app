from datetime import UTC, datetime

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def utc_now():
    return datetime.now(UTC)


# One row each time a loan application is REFUSED because the borrower
# already has an open loan. Used to slow down people who keep trying,
# and as a record staff can look at.
class ApplicationAttempt(Base):
    __tablename__ = "application_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)

    # Who tried to apply
    borrower_id: Mapped[int] = mapped_column(ForeignKey("borrowers.id"), index=True)

    # Which open loan blocked them
    open_loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id"))

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, index=True
    )