from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# The record that a borrower accepted their loan agreement.
# Never edited or deleted: it's the proof of what they agreed to.
class LoanAgreement(Base):
    __tablename__ = "loan_agreements"

    id: Mapped[int] = mapped_column(primary_key=True)
    loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id"), unique=True, index=True)
    version: Mapped[str] = mapped_column(String(20))  # which template, e.g. "1.0"
    terms_text: Mapped[str] = mapped_column(Text)  # the EXACT text that was accepted
    method: Mapped[str] = mapped_column(String(20))  # "online" or "in_office"
    accepted_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))  # borrower, or staff who recorded it
    ip_address: Mapped[str | None] = mapped_column(String(45))  # for online acceptance
    accepted_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())