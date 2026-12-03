from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Borrower, Loan, LoanProduct
from app.services.loan_calculator import calculate_flat_interest_loan


# ALL the rules for creating a loan application, in ONE place.
# Used by both the staff route and the borrower route.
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

    # 2. The product must exist AND be active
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

    # 3. The amount must fit the product's limits
    if not (product.min_amount <= principal <= product.max_amount):
        raise HTTPException(
            status_code=422,
            detail=(
                f"Amount must be between {product.min_amount} and "
                f"{product.max_amount} for {product.name}"
            ),
        )

    # 4. Only one pending application per borrower at a time
    has_pending = db.scalar(
        select(Loan).where(Loan.borrower_id == borrower.id, Loan.status == "pending")
    )
    if has_pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This borrower already has a pending loan application",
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