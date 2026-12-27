from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.v1.loans import get_loan_or_404
from app.database import get_db
from app.models import User
from app.schemas.agreement import AgreementAccept, AgreementRead
from app.security.dependencies import require_staff
from app.services.agreements import accept_agreement, get_agreement

# 🔒 Staff only
router = APIRouter(
    tags=["Loan agreements"],
    dependencies=[Depends(require_staff)],
)


@router.get("/loans/{loan_id}/agreement", response_model=AgreementRead)
def loan_agreement(loan_id: int, db: Session = Depends(get_db)):
    loan = get_loan_or_404(db, loan_id)
    return get_agreement(db, loan)


# The borrower signed a printed copy in the office; staff record it
@router.post("/loans/{loan_id}/agreement/accept-in-office", response_model=AgreementRead)
def record_signed_in_office(
    loan_id: int,
    data: AgreementAccept,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_staff),
):
    loan = get_loan_or_404(db, loan_id)
    return accept_agreement(
        db,
        loan,
        accepted_by_id=current_user.id,
        method="in_office",
        ip_address=request.client.host if request.client else None,
    )