from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Borrower, Loan, Repayment
from app.schemas.schedule import Installment, LoanSchedule, OverdueLoan
from app.utils.business_time import add_months, to_local_date, today_local

# ===== The rules (change them here) =====
GRACE_DAYS = 3  # days after the due date with no penalty
LATE_FEE_PERCENT = Decimal("5.00")  # % of the missed installment, saved on NEW loans

CENT = Decimal("0.01")
ZERO = Decimal("0.00")


# One thing the borrower owes: an installment OR a late fee.
@dataclass(eq=False)
class _Charge:
    number: int  # which installment (a late fee uses its installment's number)
    due_date: date
    amount: Decimal
    is_late_fee: bool = False
    paid: Decimal = ZERO

    @property
    def outstanding(self) -> Decimal:
        return self.amount - self.paid


def _apply_payment(charges: list[_Charge], amount: Decimal) -> None:
    """Use a payment on the charges in order: oldest first."""
    left = amount
    for charge in charges:
        if left <= 0:
            break
        part = min(charge.outstanding, left)
        charge.paid += part
        left -= part


def load_payments(db: Session, loan_id: int) -> list[tuple[date, Decimal]]:
    """A loan's payments as (business-time date, amount), oldest first."""
    rows = db.execute(
        select(Repayment.paid_at, Repayment.amount)
        .where(Repayment.loan_id == loan_id)
        .order_by(Repayment.paid_at, Repayment.id)
    ).all()
    return [(to_local_date(paid_at), amount) for paid_at, amount in rows]


def build_schedule(loan: Loan, payments: list[tuple[date, Decimal]], today: date) -> LoanSchedule:
    first_day = to_local_date(loan.disbursed_at)  # pay-out date
    term = loan.term_months
    regular = loan.monthly_installment
    last = loan.total_repayable - regular * (term - 1)  # last one absorbs rounding cents
    fee_percent = loan.late_fee_rate or ZERO
    fee_cap = loan.principal  # total late fees can never be more than this

    # 1. The installments
    installments = [
        _Charge(number=n, due_date=add_months(first_day, n), amount=last if n == term else regular)
        for n in range(1, term + 1)
    ]
    charges = list(installments)  # payment order; late fees get slotted in
    late_fees: dict[int, _Charge] = {}
    fees_total = ZERO

    # 2. Events in date order:
    #    kind 0 = an installment's first late day (due date + grace + 1) -> maybe charge a fee
    #    kind 1 = a payment
    #    Same day: the fee check comes first, so paying ON the first late day is already late.
    events = []
    for inst in installments:
        first_late_day = inst.due_date + timedelta(days=GRACE_DAYS + 1)
        if first_late_day <= today:
            events.append((first_late_day, 0, inst))
    for paid_on, amount in payments:
        events.append((paid_on, 1, amount))
    events.sort(key=lambda event: (event[0], event[1]))

    # 3. Replay the history
    for day, kind, item in events:
        if kind == 1:
            _apply_payment(charges, item)
        elif item.outstanding > 0 and fee_percent > 0:
            fee = (item.amount * fee_percent / 100).quantize(CENT, rounding=ROUND_HALF_UP)
            fee = min(fee, fee_cap - fees_total)
            if fee > 0:
                fee_charge = _Charge(number=item.number, due_date=day, amount=fee, is_late_fee=True)
                charges.insert(charges.index(item) + 1, fee_charge)  # paid right after its installment
                late_fees[item.number] = fee_charge
                fees_total += fee

    # 4. Build the answer
    result = []
    for inst in installments:
        if inst.outstanding == 0:
            installment_status = "paid"
        elif today <= inst.due_date:
            installment_status = "upcoming"
        elif today <= inst.due_date + timedelta(days=GRACE_DAYS):
            installment_status = "grace"
        else:
            installment_status = "overdue"

        fee = late_fees.get(inst.number)
        result.append(
            Installment(
                number=inst.number,
                due_date=inst.due_date,
                amount_due=inst.amount,
                amount_paid=inst.paid,
                outstanding=inst.outstanding,
                late_fee=fee.amount if fee else ZERO,
                late_fee_outstanding=fee.outstanding if fee else ZERO,
                status=installment_status,
            )
        )

    total_paid = sum((amount for _, amount in payments), ZERO)
    unpaid_fees = [f for f in late_fees.values() if f.outstanding > 0]
    fees_outstanding = sum((f.outstanding for f in unpaid_fees), ZERO)

    past_due = [i for i in installments if i.outstanding > 0 and i.due_date < today]
    arrears = sum((i.outstanding for i in past_due), ZERO) + fees_outstanding

    late_dates = [i.due_date for i in past_due] + [f.due_date for f in unpaid_fees]
    days_past_due = (today - min(late_dates)).days if late_dates else 0

    upcoming = [i for i in result if i.outstanding > 0 and i.due_date >= today]
    next_installment = upcoming[0] if upcoming else None

    total_owed = loan.total_repayable + fees_total

    return LoanSchedule(
        loan_id=loan.id,
        status=loan.status,
        grace_days=GRACE_DAYS,
        late_fee_percent=fee_percent,
        installments=result,
        total_repayable=loan.total_repayable,
        total_late_fees=fees_total,
        late_fees_outstanding=fees_outstanding,
        total_owed=total_owed,
        total_paid=total_paid,
        balance=total_owed - total_paid,
        arrears=arrears,
        is_overdue=any(i.status == "overdue" for i in result) or fees_outstanding > 0,
        days_past_due=days_past_due,
        next_due_date=next_installment.due_date if next_installment else None,
        next_due_amount=next_installment.outstanding if next_installment else None,
    )


def is_paid_out(loan: Loan) -> bool:
    return loan.status in ("active", "closed") and loan.disbursed_at is not None


def get_loan_schedule(db: Session, loan: Loan) -> LoanSchedule:
    """The schedule for ONE loan."""
    if not is_paid_out(loan):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This loan has not been paid out yet, so it has no repayment schedule.",
        )
    return build_schedule(loan, load_payments(db, loan.id), today_local())


def list_overdue_loans(db: Session) -> list[OverdueLoan]:
    """Every ACTIVE loan that is overdue, most overdue first."""
    today = today_local()

    rows = db.execute(
        select(Loan, Borrower)
        .join(Borrower, Loan.borrower_id == Borrower.id)
        .where(Loan.status == "active")
    ).all()
    if not rows:
        return []

    # ONE query for the payments of all these loans
    payments_by_loan: dict[int, list[tuple[date, Decimal]]] = defaultdict(list)
    payment_rows = db.execute(
        select(Repayment.loan_id, Repayment.paid_at, Repayment.amount)
        .where(Repayment.loan_id.in_([loan.id for loan, _ in rows]))
        .order_by(Repayment.paid_at, Repayment.id)
    ).all()
    for loan_id, paid_at, amount in payment_rows:
        payments_by_loan[loan_id].append((to_local_date(paid_at), amount))

    overdue = []
    for loan, borrower in rows:
        schedule = build_schedule(loan, payments_by_loan[loan.id], today)
        if schedule.is_overdue:
            overdue.append(
                OverdueLoan(
                    loan_id=loan.id,
                    borrower_id=borrower.id,
                    borrower_name=f"{borrower.first_name} {borrower.surname}",
                    phone=borrower.phone,
                    arrears=schedule.arrears,
                    late_fees=schedule.late_fees_outstanding,
                    days_past_due=schedule.days_past_due,
                    balance=schedule.balance,
                    next_due_date=schedule.next_due_date,
                )
            )

    overdue.sort(key=lambda item: item.days_past_due, reverse=True)

    

# ===== Totals for the dashboard =====

@dataclass
class PortfolioTotals:
    outstanding_balance: Decimal  # everything still owed on active loans, incl. late fees
    loans_overdue: int
    overdue_arrears: Decimal  # how much the overdue loans are behind by
    late_fees_outstanding: Decimal  # unpaid late fees on active loans


def get_portfolio_totals(db: Session) -> PortfolioTotals:
    """Replay every active loan once and add up the numbers the dashboard needs."""
    today = today_local()

    loans = db.scalars(select(Loan).where(Loan.status == "active")).all()

    # ONE query for the payments of all active loans (a join, not a long IN list)
    payments_by_loan: dict[int, list[tuple[date, Decimal]]] = defaultdict(list)
    payment_rows = db.execute(
        select(Repayment.loan_id, Repayment.paid_at, Repayment.amount)
        .join(Loan, Repayment.loan_id == Loan.id)
        .where(Loan.status == "active")
        .order_by(Repayment.paid_at, Repayment.id)
    ).all()
    for loan_id, paid_at, amount in payment_rows:
        payments_by_loan[loan_id].append((to_local_date(paid_at), amount))

    outstanding = ZERO
    overdue_count = 0
    overdue_arrears = ZERO
    fees_outstanding = ZERO

    for loan in loans:
        schedule = build_schedule(loan, payments_by_loan[loan.id], today)
        outstanding += schedule.balance
        fees_outstanding += schedule.late_fees_outstanding
        if schedule.is_overdue:
            overdue_count += 1
            overdue_arrears += schedule.arrears

    return PortfolioTotals(
        outstanding_balance=outstanding,
        loans_overdue=overdue_count,
        overdue_arrears=overdue_arrears,
        late_fees_outstanding=fees_outstanding,
    )
    return overdue