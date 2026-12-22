from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# One payment towards a loan = one row.
# Payments are NEVER edited or deleted: money history must stay honest.
class Repayment(Base):
    __tablename__ = "repayments"

    id: Mapped[int] = mapped_column(primary_key=True)

    loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id"), index=True)

    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))

    # "cash", "ecocash" or "bank"
    method: Mapped[str] = mapped_column(String(20))

    # Receipt number or transaction ID. unique=True: the same payment
    # can never be recorded twice
    reference: Mapped[str] = mapped_column(String(100), unique=True)

    # Which staff member received or recorded it
    received_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))

    paid_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )