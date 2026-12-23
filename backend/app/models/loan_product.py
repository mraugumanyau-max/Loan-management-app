from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# A type of loan the business offers (like an item on a menu)
class LoanProduct(Base):
    __tablename__ = "loan_products"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)

    # NEW: a short explanation for borrowers. Optional ("| None"), see below.
    description: Mapped[str | None] = mapped_column(String(500))

    # Flat interest per month, as a percentage: 10.00 means 10% per month
    monthly_interest_rate: Mapped[Decimal] = mapped_column(Numeric(5, 2))

    # How many months the borrower has to repay
    term_months: Mapped[int] = mapped_column()

    # Smallest and biggest amount allowed for this product
    min_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    max_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))

    # Inactive products can't be used for NEW loans, but old loans keep them
    is_active: Mapped[bool] = mapped_column(default=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )