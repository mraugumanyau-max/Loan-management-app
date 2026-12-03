from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, Loan, LoanProduct, User
from app.schemas.borrower import BorrowerRead
from app.schemas.loan import LoanRead, MyLoanApplication
from app.schemas.loan_product import LoanProductRead
from app.security.dependencies import require_borrower
from app.services.loan_applications import create_loan_application

# Routes for a logged-in BORROWER to see and do things for THEMSELVES.
# No borrower id in any URL or body: we work out "who you are" from the token.
router = APIRouter(prefix="/me", tags=["My account (borrowers)"])


# A dependency that builds on another dependency:
# require_borrower checks the role, then we find their borrower record
def get_my_borrower(
    current_user: User = Depends(require_borrower),
    db: Session = Depends(get_db),
) -> Borrower:
    borrower = db.scalar(select(Borrower).where(Borrower.user_id == current_user.id))
    if borrower is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Borrower profile not found",
        )
    return borrower


@router.get("/profile", response_model=BorrowerRead)
def my_profile(me: Borrower = Depends(get_my_borrower)):
    return me


# Borrowers only see products they can actually apply for
@router.get(
    "/loan-products",
    response_model=list[LoanProductRead],
    dependencies=[Depends(require_borrower)],
)
def my_available_products(db: Session = Depends(get_db)):
    return db.scalars(
        select(LoanProduct)
        .where(LoanProduct.is_active.is_(True))
        .order_by(LoanProduct.id)
    ).all()


@router.post("/loans", response_model=LoanRead, status_code=status.HTTP_201_CREATED)
def apply_for_loan(
    data: MyLoanApplication,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    # Same shared rules as staff. The borrower is always "me", never chosen.
    return create_loan_application(
        db,
        borrower=me,
        loan_product_id=data.loan_product_id,
        principal=data.principal,
        created_by_id=me.user_id,  # the borrower captured it themselves
    )


@router.get("/loans", response_model=list[LoanRead])
def my_loans(
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    # Newest first
    return db.scalars(
        select(Loan).where(Loan.borrower_id == me.id).order_by(Loan.id.desc())
    ).all()


@router.get("/loans/{loan_id}", response_model=LoanRead)
def my_loan(
    loan_id: int,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    # OWNERSHIP CHECK: the loan must have this id AND belong to me
    loan = db.scalar(
        select(Loan).where(Loan.id == loan_id, Loan.borrower_id == me.id)
    )
    # 404 (not 403) for someone else's loan, so we don't even reveal it exists
    if loan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Loan not found",
        )
    return loan