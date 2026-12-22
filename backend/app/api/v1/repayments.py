from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.loans import get_loan_or_404
from app.database import get_db
from app.models import Repayment, User
from app.schemas.repayment import LoanBalance, RepaymentCreate, RepaymentRead
from app.security.dependencies import require_staff
from app.services.repayments import get_loan_balance, record_repayment

# 🔒 Staff only. These routes hang off a loan: /loans/{loan_id}/...
router = APIRouter(
    prefix="/loans",
    tags=["Repayments"],
    dependencies=[Depends(require_staff)],
)


@router.post(
    "/{loan_id}/repayments",
    response_model=RepaymentRead,
    status_code=status.HTTP_201_CREATED,
)
def create_repayment(
    loan_id: int,
    data: RepaymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    loan = get_loan_or_404(db, loan_id)
    return record_repayment(
        db,
        loan=loan,
        amount=data.amount,
        method=data.method,
        reference=data.reference,
        received_by_id=current_user.id,
    )


@router.get("/{loan_id}/repayments", response_model=list[RepaymentRead])
def list_repayments(loan_id: int, db: Session = Depends(get_db)):
    get_loan_or_404(db, loan_id)  # 404 if the loan doesn't exist
    return db.scalars(
        select(Repayment).where(Repayment.loan_id == loan_id).order_by(Repayment.id)
    ).all()


@router.get("/{loan_id}/balance", response_model=LoanBalance)
def loan_balance(loan_id: int, db: Session = Depends(get_db)):
    loan = get_loan_or_404(db, loan_id)
    return get_loan_balance(db, loan)