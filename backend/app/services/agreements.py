from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Borrower, Loan, LoanAgreement, LoanProduct
from app.schemas.agreement import AgreementRead
from app.services.schedule import GRACE_DAYS

# Change the version whenever you change the wording below
AGREEMENT_VERSION = "1.0"

# Agreements exist from approval onwards
AGREEMENT_STATUSES = ("approved", "active", "closed")

CENT = Decimal("0.01")


def _money(amount: Decimal) -> str:
    return f"${amount:,.2f}"


def build_terms_text(loan: Loan, borrower: Borrower, product_name: str) -> str:
    """The agreement, in plain words, built from the loan's own numbers."""
    term = loan.term_months
    regular = loan.monthly_installment
    last = loan.total_repayable - regular * (term - 1)
    fee_rate = loan.late_fee_rate or Decimal("0")

    # How the repayments are described
    if term == 1:
        repayment = f"You will repay {_money(loan.total_repayable)} in one payment."
    elif last == regular:
        repayment = f"You will repay in {term} monthly installments of {_money(regular)}."
    else:
        repayment = (
            f"You will repay in {term} monthly installments: {term - 1} of {_money(regular)} "
            f"and a final installment of {_money(last)}."
        )

    # The late fee rule (only if this loan has one)
    if fee_rate > 0:
        example = (regular * fee_rate / 100).quantize(CENT, rounding=ROUND_HALF_UP)
        late_fees = (
            f"If an installment is not paid in full within {GRACE_DAYS} days after its due date, "
            f"a one-time late fee of {fee_rate}% of that installment will be charged "
            f"(for example {_money(example)} on an installment of {_money(regular)}). "
            "No late fee is charged on another late fee, and all late fees together will never "
            f"be more than the amount borrowed ({_money(loan.principal)})."
        )
    else:
        late_fees = (
            "No late fees apply to this loan. An installment that is not paid within "
            f"{GRACE_DAYS} days after its due date will be recorded as overdue."
        )

    lines = [
        "LOAN AGREEMENT",
        "",
        f"Lender: {settings.app_name}",
        f"Borrower: {borrower.first_name} {borrower.surname}",
        f"National ID: {borrower.national_id}",
        f"Phone: {borrower.phone}",
        f"Address: {borrower.address}",
        f"Loan number: {loan.id}",
        f"Loan product: {product_name}",
        f"Agreement version: {AGREEMENT_VERSION}",
        "",
        "1. THE LOAN",
        f"The lender will lend you {_money(loan.principal)}. You will receive this amount "
        "when the loan is paid out at the office.",
        "",
        "2. INTEREST",
        f"Interest is charged at a flat rate of {loan.monthly_interest_rate}% per month on the "
        f"amount borrowed, for {term} {'month' if term == 1 else 'months'}. "
        f"Total interest: {_money(loan.interest_amount)}. "
        f"Total amount to repay: {_money(loan.total_repayable)}.",
        "",
        "3. REPAYMENTS",
        repayment,
        "The first payment is due one month after the date the loan is paid out, and then on the "
        "same day of each following month. If a month does not have that day, the payment is due "
        "on the last day of that month.",
        "",
        "4. HOW PAYMENTS ARE USED",
        "Each payment is used for the oldest amount owed first: the oldest installment, then any "
        "late fee on it, then the next installment.",
        "",
        "5. GRACE PERIOD AND LATE FEES",
        late_fees,
        "",
        "6. EARLY REPAYMENT",
        "You may repay the loan at any time. The total amount to repay stated in section 2 "
        "remains payable.",
        "",
        "7. HOW TO PAY",
        "You can pay in cash at our office, by EcoCash or by bank transfer. Always keep your "
        "receipt or transaction reference.",
        "",
        "8. DECLARATION",
        "I confirm that the information I gave is true, that I have read and understood this "
        "agreement, and that I agree to repay the loan as set out above.",
    ]
    return "\n".join(lines)


def _get_record(db: Session, loan_id: int) -> LoanAgreement | None:
    return db.scalar(select(LoanAgreement).where(LoanAgreement.loan_id == loan_id))


def _generate_terms(db: Session, loan: Loan) -> str:
    borrower = db.get(Borrower, loan.borrower_id)
    product = db.get(LoanProduct, loan.loan_product_id)
    product_name = product.name if product else f"Product #{loan.loan_product_id}"
    return build_terms_text(loan, borrower, product_name)


def get_agreement(db: Session, loan: Loan) -> AgreementRead:
    """The accepted agreement if there is one, otherwise the text to be accepted."""
    if loan.status not in AGREEMENT_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The loan agreement is available once the loan has been approved.",
        )

    record = _get_record(db, loan.id)
    if record is not None:
        # Show EXACTLY what was accepted, not a fresh copy
        return AgreementRead(
            loan_id=loan.id,
            version=record.version,
            terms_text=record.terms_text,
            is_accepted=True,
            accepted_at=record.accepted_at,
            method=record.method,
            accepted_by_id=record.accepted_by_id,
            can_accept=False,
        )

    return AgreementRead(
        loan_id=loan.id,
        version=AGREEMENT_VERSION,
        terms_text=_generate_terms(db, loan),
        is_accepted=False,
        accepted_at=None,
        method=None,
        accepted_by_id=None,
        can_accept=loan.status == "approved",  # paid-out loans from before agreements: no
    )


def accept_agreement(
    db: Session,
    loan: Loan,
    *,
    accepted_by_id: int,
    method: str,
    ip_address: str | None,
) -> AgreementRead:
    """Save the acceptance, with a copy of the exact text."""
    if loan.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An agreement can only be accepted for an approved loan that has not been paid out.",
        )
    if _get_record(db, loan.id) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This loan agreement has already been accepted.",
        )

    record = LoanAgreement(
        loan_id=loan.id,
        version=AGREEMENT_VERSION,
        terms_text=_generate_terms(db, loan),
        method=method,
        accepted_by_id=accepted_by_id,
        ip_address=ip_address,
    )
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        # Accepted twice at the same moment (e.g. a double click)
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This loan agreement has already been accepted.",
        )
    return get_agreement(db, loan)


def require_agreement_accepted(db: Session, loan: Loan) -> None:
    """Called before pay-out: no accepted agreement, no cash."""
    if loan.status == "approved" and _get_record(db, loan.id) is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The borrower must accept the loan agreement before the loan can be paid out.",
        )