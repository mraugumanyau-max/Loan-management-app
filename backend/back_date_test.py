"""TESTING ONLY: pretend a loan was paid out some days ago, to test due dates,
grace periods, late fees and the overdue list.

Run from the backend folder:  python backdate_test_loan.py
"""

from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.config import settings
from app.database import SessionLocal
from app.models import Loan

# Safety: never run this against real data
if not settings.debug:
    raise SystemExit("Refusing to run: this is for testing only (set DEBUG=true in .env).")

loan_id = int(input("Test loan id: "))
days = int(input("Pretend it was paid out how many days ago? "))

db = SessionLocal()
loan = db.get(Loan, loan_id)

if loan is None:
    raise SystemExit(f"Loan #{loan_id} not found.")
if loan.status != "active":
    raise SystemExit(f"Loan #{loan_id} is '{loan.status}'. Only ACTIVE loans can be back-dated.")

loan.disbursed_at = datetime.now(UTC) - timedelta(days=days)
loan.late_fee_rate = Decimal("5.00")  # so late fees apply to this test loan
db.commit()

print(f"Loan #{loan_id} now looks paid out {days} days ago, with a 5% late fee.")
db.close()