from decimal import ROUND_HALF_UP, Decimal

# Money is rounded to whole cents
CENT = Decimal("0.01")


def calculate_flat_interest_loan(
    principal: Decimal, monthly_interest_rate: Decimal, term_months: int
) -> dict:
    # Flat interest: charged on the ORIGINAL amount for every month of the term
    interest_amount = (
        principal * monthly_interest_rate / Decimal(100) * term_months
    ).quantize(CENT, rounding=ROUND_HALF_UP)

    total_repayable = principal + interest_amount

    monthly_installment = (total_repayable / term_months).quantize(
        CENT, rounding=ROUND_HALF_UP
    )

    return {
        "interest_amount": interest_amount,
        "total_repayable": total_repayable,
        "monthly_installment": monthly_installment,
    }