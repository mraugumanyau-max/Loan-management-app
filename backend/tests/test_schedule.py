"""Tests for the repayment schedule, grace period and late fees.

These use a pretend loan object, not the database, so they run in a fraction of a second.
Example loan: $1,000 at 5% flat for 12 months -> $1,600 total, $133.33 a month
(the last installment is $133.37), paid out on 10 January 2027.
First due date: 10 Feb. Grace period ends 13 Feb. Late fee charged from 14 Feb.
"""

from datetime import date, datetime
from decimal import Decimal
from types import SimpleNamespace

from app.services.schedule import build_schedule
from app.utils.business_time import add_months


def make_loan(**changes):
    """A pretend loan with the fields build_schedule() reads. Override any of them."""
    loan = SimpleNamespace(
        id=1,
        status="active",
        principal=Decimal("1000.00"),
        total_repayable=Decimal("1600.00"),
        monthly_installment=Decimal("133.33"),
        term_months=12,
        late_fee_rate=Decimal("5.00"),
        disbursed_at=datetime(2027, 1, 10, 8, 0),  # stored as UTC, like the database
    )
    for name, value in changes.items():
        setattr(loan, name, value)
    return loan


def money(text):
    return Decimal(text)


# ===== Dates =====


def test_add_months_keeps_the_same_day():
    assert add_months(date(2027, 1, 10), 1) == date(2027, 2, 10)


def test_add_months_uses_last_day_of_short_month():
    assert add_months(date(2027, 1, 31), 1) == date(2027, 2, 28)  # 2027 is not a leap year
    assert add_months(date(2028, 1, 31), 1) == date(2028, 2, 29)  # 2028 is


def test_add_months_crosses_into_next_year():
    assert add_months(date(2027, 12, 15), 1) == date(2028, 1, 15)


def test_due_dates_return_to_the_31st_after_february():
    loan = make_loan(disbursed_at=datetime(2027, 1, 31, 8, 0))
    schedule = build_schedule(loan, payments=[], today=date(2027, 1, 31))
    assert schedule.installments[0].due_date == date(2027, 2, 28)
    assert schedule.installments[1].due_date == date(2027, 3, 31)


# ===== The installments =====


def test_installments_add_up_exactly_to_the_total():
    schedule = build_schedule(make_loan(), payments=[], today=date(2027, 1, 10))
    assert len(schedule.installments) == 12
    assert sum(i.amount_due for i in schedule.installments) == money("1600.00")
    assert schedule.installments[-1].amount_due == money("133.37")  # absorbs rounding cents


def test_nothing_due_before_the_first_due_date():
    schedule = build_schedule(make_loan(), payments=[], today=date(2027, 2, 9))
    assert schedule.arrears == money("0.00")
    assert schedule.is_overdue is False
    assert schedule.installments[0].status == "upcoming"
    assert schedule.next_due_date == date(2027, 2, 10)
    assert schedule.next_due_amount == money("133.33")


# ===== Grace period and late fees =====


def test_within_grace_period_no_fee():
    schedule = build_schedule(make_loan(), payments=[], today=date(2027, 2, 13))
    assert schedule.installments[0].status == "grace"
    assert schedule.arrears == money("133.33")
    assert schedule.total_late_fees == money("0.00")
    assert schedule.is_overdue is False


def test_first_late_day_charges_a_five_percent_fee():
    schedule = build_schedule(make_loan(), payments=[], today=date(2027, 2, 14))
    first = schedule.installments[0]
    assert first.status == "overdue"
    assert first.late_fee == money("6.67")  # 5% of 133.33, rounded half up
    assert schedule.arrears == money("140.00")  # 133.33 + 6.67
    assert schedule.days_past_due == 4
    assert schedule.is_overdue is True


def test_paying_on_the_last_grace_day_avoids_the_fee():
    payments = [(date(2027, 2, 13), money("133.33"))]
    schedule = build_schedule(make_loan(), payments, today=date(2027, 3, 1))
    assert schedule.installments[0].status == "paid"
    assert schedule.total_late_fees == money("0.00")
    assert schedule.is_overdue is False


def test_paying_on_the_first_late_day_is_already_late():
    payments = [(date(2027, 2, 14), money("133.33"))]
    schedule = build_schedule(make_loan(), payments, today=date(2027, 3, 1))
    first = schedule.installments[0]
    assert first.status == "paid"  # the installment itself is covered...
    assert first.late_fee_outstanding == money("6.67")  # ...but the fee is still owed
    assert schedule.arrears == money("6.67")
    assert schedule.is_overdue is True


def test_half_payment_leaves_arrears_and_a_fee():
    payments = [(date(2027, 2, 5), money("66.67"))]
    schedule = build_schedule(make_loan(), payments, today=date(2027, 2, 20))
    first = schedule.installments[0]
    assert first.amount_paid == money("66.67")
    assert first.outstanding == money("66.66")
    assert first.late_fee == money("6.67")  # fee is on the installment, not on what's left
    assert schedule.arrears == money("73.33")  # 66.66 + 6.67


def test_payments_go_to_the_oldest_amount_first():
    # Two missed installments (Feb and Mar), each with a fee; then 140.00 is paid
    payments = [(date(2027, 3, 20), money("140.00"))]
    schedule = build_schedule(make_loan(), payments, today=date(2027, 3, 20))
    first, second = schedule.installments[0], schedule.installments[1]
    # 140.00 = installment 1 (133.33) + its fee (6.67)
    assert first.outstanding == money("0.00")
    assert first.late_fee_outstanding == money("0.00")
    # Installment 2 and its fee are untouched
    assert second.outstanding == money("133.33")
    assert second.late_fee_outstanding == money("6.67")
    assert schedule.arrears == money("140.00")


def test_old_loans_without_a_fee_rate_get_no_fees():
    schedule = build_schedule(make_loan(late_fee_rate=Decimal("0.00")), payments=[], today=date(2027, 3, 20))
    assert schedule.is_overdue is True  # still overdue...
    assert schedule.total_late_fees == money("0.00")  # ...but never charged a fee


def test_late_fees_never_exceed_the_principal():
    # Tiny principal so the cap is reached: fees would be 6.67 + 6.67 + 6.67
    loan = make_loan(principal=Decimal("10.00"))
    schedule = build_schedule(loan, payments=[], today=date(2027, 4, 20))
    assert schedule.total_late_fees == money("10.00")  # 6.67 + 3.33, then nothing


# ===== Totals =====


def test_balance_includes_late_fees():
    schedule = build_schedule(make_loan(), payments=[], today=date(2027, 2, 20))
    assert schedule.total_owed == money("1606.67")  # 1600.00 + 6.67
    assert schedule.balance == money("1606.67")


def test_fully_paid_loan_has_nothing_left():
    payments = [(date(2027, 1, 20), money("1600.00"))]
    schedule = build_schedule(make_loan(), payments, today=date(2027, 6, 1))
    assert all(i.status == "paid" for i in schedule.installments)
    assert schedule.balance == money("0.00")
    assert schedule.arrears == money("0.00")
    assert schedule.next_due_date is None