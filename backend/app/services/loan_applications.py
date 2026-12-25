from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Borrower, Loan, LoanProduct
from app.services.loan_calculator import calculate_flat_interest_loan

# A borrower may only have ONE loan in any of these statuses at a time
OPEN_LOAN_STATUSES = ("pending", "approved", "active")

# What to tell the user, depending on the open loan's status
OPEN_LOAN_MESSAGES = {
    "pending": "This borrower already has a loan application waiting for approval.",
    "approved": "This borrower already has an approved loan waiting to be paid out.",
    "active": "This borrower still has an unpaid loan. It must be fully repaid before applying again.",
}


def find_open_loan(db: Session, borrower_id: int, exclude_loan_id: int | None = None) -> Loan | None:
    """Return the borrower's open loan (pending, approved or active), or None.

    exclude_loan_id: ignore this loan (used when approving, so a loan
    doesn't count against itself).
    """
    query = select(Loan).where(
        Loan.borrower_id == borrower_id,
        Loan.status.in_(OPEN_LOAN_STATUSES),  # status is ONE OF these
    )
    if exclude_loan_id is not None:
        query = query.where(Loan.id != exclude_loan_id)
    return db.scalar(query)


# ALL the rules for creating a loan application, in ONE place.
# Used by both the staff route (POST /loans) and the borrower route (POST /me/loans).
def create_loan_application(
    db: Session,
    borrower: Borrower,
    loan_product_id: int,
    principal: Decimal,
    created_by_id: int,
) -> Loan:
    # 1. The borrower must have passed KYC
    if borrower.kyc_status != "verified":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This borrower must be KYC verified before applying for a loan",
        )

    # 2. NEW: one loan at a time. No pending, approved or unpaid (active) loan allowed.
    open_loan = find_open_loan(db, borrower.id)
    if open_loan:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{OPEN_LOAN_MESSAGES[open_loan.status]} (Loan #{open_loan.id})",
        )

    # 3. The product must exist AND be active
    product = db.get(LoanProduct, loan_product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Loan product not found"
        )
    if not product.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This loan product is not available",
        )

    # 4. The amount must fit the product's limits
    if not (product.min_amount <= principal <= product.max_amount):
        raise HTTPException(
            status_code=422,
            detail=(
                f"Amount must be between {product.min_amount} and "
                f"{product.max_amount} for {product.name}"
            ),
        )

    # 5. Calculate the money
    figures = calculate_flat_interest_loan(
        principal, product.monthly_interest_rate, product.term_months
    )

    # 6. Create the loan, copying the product's rate and term (snapshot)
    loan = Loan(
        borrower_id=borrower.id,
        loan_product_id=product.id,
        principal=principal,
        monthly_interest_rate=product.monthly_interest_rate,
        term_months=product.term_months,
        **figures,
        status="pending",
        created_by_id=created_by_id,
    )
    db.add(loan)
    db.commit()
    db.refresh(loan)
    return loan