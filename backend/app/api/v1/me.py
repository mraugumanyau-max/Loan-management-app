from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Borrower, Loan, LoanProduct, Repayment, User
from app.schemas.agreement import AgreementAccept, AgreementRead
from app.schemas.borrower import BorrowerRead
from app.schemas.loan import LoanRead, MyLoanApplication
from app.schemas.loan_product import LoanProductRead
from app.schemas.repayment import LoanBalance, RepaymentRead
from app.schemas.schedule import LoanSchedule
from app.security.dependencies import require_borrower
from app.services.agreements import accept_agreement, get_agreement
from app.services.loan_applications import create_loan_application
from app.services.repayments import get_loan_balance
from app.services.schedule import get_loan_schedule
from app.schemas.profile import MyProfileUpdate
from app.services.profile import update_my_profile

router = APIRouter(prefix="/me", tags=["My account (borrowers)"])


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


# OWNERSHIP CHECK: the loan must have this id AND belong to me. Otherwise 404.
def get_my_loan_or_404(db: Session, me: Borrower, loan_id: int) -> Loan:
    loan = db.scalar(select(Loan).where(Loan.id == loan_id, Loan.borrower_id == me.id))
    if loan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Loan not found",
        )
    return loan


@router.get("/profile", response_model=BorrowerRead)
def my_profile(me: Borrower = Depends(get_my_borrower)):
    return me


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
    return create_loan_application(
        db,
        borrower=me,
        loan_product_id=data.loan_product_id,
        principal=data.principal,
        created_by_id=me.user_id,
    )


@router.get("/loans", response_model=list[LoanRead])
def my_loans(
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    return db.scalars(
        select(Loan).where(Loan.borrower_id == me.id).order_by(Loan.id.desc())
    ).all()


@router.get("/loans/{loan_id}", response_model=LoanRead)
def my_loan(
    loan_id: int,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    return get_my_loan_or_404(db, me, loan_id)


@router.get("/loans/{loan_id}/repayments", response_model=list[RepaymentRead])
def my_loan_repayments(
    loan_id: int,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    loan = get_my_loan_or_404(db, me, loan_id)
    return db.scalars(
        select(Repayment).where(Repayment.loan_id == loan.id).order_by(Repayment.id)
    ).all()


@router.get("/loans/{loan_id}/balance", response_model=LoanBalance)
def my_loan_balance(
    loan_id: int,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    loan = get_my_loan_or_404(db, me, loan_id)
    return get_loan_balance(db, loan)


@router.get("/loans/{loan_id}/schedule", response_model=LoanSchedule)
def my_loan_schedule(
    loan_id: int,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    loan = get_my_loan_or_404(db, me, loan_id)
    return get_loan_schedule(db, loan)


# NEW: read my loan agreement
@router.get("/loans/{loan_id}/agreement", response_model=AgreementRead)
def my_loan_agreement(
    loan_id: int,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    loan = get_my_loan_or_404(db, me, loan_id)
    return get_agreement(db, loan)


# NEW: accept my loan agreement online
@router.post("/loans/{loan_id}/agreement/accept", response_model=AgreementRead)
def accept_my_loan_agreement(
    loan_id: int,
    data: AgreementAccept,
    request: Request,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    loan = get_my_loan_or_404(db, me, loan_id)
    return accept_agreement(
        db,
        loan,
        accepted_by_id=me.user_id,
        method="online",
        ip_address=request.client.host if request.client else None,
    )


# NEW: update my own details (only while not yet verified)
@router.patch("/profile", response_model=BorrowerRead)
def update_my_profile_route(
    data: MyProfileUpdate,
    me: Borrower = Depends(get_my_borrower),
    db: Session = Depends(get_db),
):
    return update_my_profile(db, me, data)