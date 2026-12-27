"""Shortcuts used by the API tests."""

from decimal import Decimal

from sqlalchemy import select

from app.models import Borrower, LoanProduct, User
from app.security.passwords import hash_password
from tests.database import TestingSessionLocal

API = "/api/v1"
BORROWER_PASSWORD = "Str0ng!Passw0rd"
STAFF_PASSWORD = "Staff!Passw0rd1"


def auth(token: str) -> dict:
    """The header that sends a token, like the frontend does."""
    return {"Authorization": f"Bearer {token}"}


def login(client, username: str, password: str) -> str:
    response = client.post(f"{API}/auth/login", data={"username": username, "password": password})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def create_staff(client, role: str, username: str) -> str:
    """Create an admin or officer directly in the test database, then log in. Returns a token."""
    db = TestingSessionLocal()
    db.add(
        User(
            full_name=f"Test {role.title()}",
            username=username,
            password_hash=hash_password(STAFF_PASSWORD),
            role=role,
            is_active=True,
        )
    )
    db.commit()
    db.close()
    return login(client, username, STAFF_PASSWORD)


def register_borrower(client, number: int) -> str:
    """Sign up through the real register endpoint. Returns the borrower's email (their login)."""
    email = f"borrower{number}@example.com"
    response = client.post(
        f"{API}/auth/register",
        json={
            "first_name": "Test",
            "surname": f"Borrower{number}",
            "national_id": f"63-{number:06d}A47",
            "phone": f"077{number:07d}",
            "email": email,
            "address": "12 Main Street, Harare",
            "employer": "Ministry of Health",
            "password": BORROWER_PASSWORD,
        },
    )
    assert response.status_code in (200, 201), response.text
    return email


def verify_borrower(email: str) -> None:
    """Mark a borrower as KYC verified (setup shortcut)."""
    db = TestingSessionLocal()
    borrower = db.scalar(select(Borrower).where(Borrower.email == email))
    borrower.kyc_status = "verified"
    db.commit()
    db.close()


def create_product() -> int:
    """A $100–$5,000 product at 5% flat for 12 months. Returns its id."""
    db = TestingSessionLocal()
    product = LoanProduct(
        name="Civil Servant Loan",
        description="Test product",
        monthly_interest_rate=Decimal("5.00"),
        term_months=12,
        min_amount=Decimal("100.00"),
        max_amount=Decimal("5000.00"),
        is_active=True,
    )
    db.add(product)
    db.commit()
    product_id = product.id
    db.close()
    return product_id


def new_verified_borrower(client, number: int) -> str:
    """Register + verify + log in. Returns the borrower's token."""
    email = register_borrower(client, number)
    verify_borrower(email)
    return login(client, email, BORROWER_PASSWORD)


def make_active_loan(client) -> dict:
    """The whole journey up to a paid-out $1,000 loan. Returns the tokens and the loan id."""
    admin = create_staff(client, "admin", "admin1")
    officer = create_staff(client, "officer", "officer1")
    borrower = new_verified_borrower(client, 1)
    product_id = create_product()

    loan = client.post(
        f"{API}/me/loans",
        json={"loan_product_id": product_id, "principal": "1000.00"},
        headers=auth(borrower),
    )
    assert loan.status_code == 201, loan.text
    loan_id = loan.json()["id"]

    approved = client.post(f"{API}/loans/{loan_id}/approve", headers=auth(admin))
    assert approved.status_code in (200, 201), approved.text

    accepted = client.post(
        f"{API}/me/loans/{loan_id}/agreement/accept", json={"accepted": True}, headers=auth(borrower)
    )
    assert accepted.status_code == 200, accepted.text

    paid_out = client.post(
        f"{API}/loans/{loan_id}/disburse",
        json={"method": "cash", "reference": "RCPT-0001"},
        headers=auth(officer),
    )
    assert paid_out.status_code in (200, 201), paid_out.text

    return {"admin": admin, "officer": officer, "borrower": borrower, "loan_id": loan_id}