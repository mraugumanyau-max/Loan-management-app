from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, ForeignKey, Index, Numeric, String, func  # NEW: Index
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# One loan = one row.
# Status goes: pending → approved → active → closed   (or pending → rejected)
class Loan(Base):
    __tablename__ = "loans"

    # NEW: a pay-out reference can only be used ONCE across all loans.
    # (Empty references, for loans not paid out yet, are allowed many times.)
    __table_args__ = (
        Index("uq_loans_disbursement_reference", "disbursement_reference", unique=True),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    # Who is borrowing, and which product they chose
    borrower_id: Mapped[int] = mapped_column(ForeignKey("borrowers.id"), index=True)
    loan_product_id: Mapped[int] = mapped_column(ForeignKey("loan_products.id"))

    # The amount borrowed
    principal: Mapped[Decimal] = mapped_column(Numeric(12, 2))

    # COPIED from the product on the day of applying (a "snapshot")
    monthly_interest_rate: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    term_months: Mapped[int] = mapped_column()

    # Calculated by services/loan_calculator.py
    interest_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    total_repayable: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    monthly_installment: Mapped[Decimal] = mapped_column(Numeric(12, 2))
        # Late fee in % of a missed installment, saved when the loan is created. Old loans = 0.
    late_fee_rate: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), nullable=False, default=Decimal("0.00"), server_default="0"
    )

    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)

    # Which staff member (or borrower) captured the application
    created_by_id: Mapped[int] = mapped_column(ForeignKey("users.id"))

    # Filled in when an admin approves or rejects
    decided_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    rejection_reason: Mapped[str | None] = mapped_column(String(255))

    # Filled in when the money is paid out
    disbursed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    disbursed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    disbursement_method: Mapped[str | None] = mapped_column(String(20))
    disbursement_reference: Mapped[str | None] = mapped_column(String(100))


    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()

    )