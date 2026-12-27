"""API tests: the real endpoints, a throw-away database."""

from decimal import Decimal

from tests.helpers import (
    API,
    BORROWER_PASSWORD,
    auth,
    create_product,
    create_staff,
    login,
    make_active_loan,
    new_verified_borrower,
    register_borrower,
)


# ===== Basics =====


def test_health_check(client):
    assert client.get(f"{API}/health").status_code == 200


def test_wrong_password_is_rejected(client):
    email = register_borrower(client, 1)
    response = client.post(f"{API}/auth/login", data={"username": email, "password": "WrongPassword1!"})
    assert response.status_code == 401


def test_no_token_is_rejected(client):
    assert client.get(f"{API}/me/profile").status_code == 401


# ===== Who can do what =====


def test_borrower_cannot_use_staff_routes(client):
    borrower = login(client, register_borrower(client, 1), BORROWER_PASSWORD)
    assert client.get(f"{API}/borrowers", headers=auth(borrower)).status_code == 403
    assert client.get(f"{API}/dashboard/summary", headers=auth(borrower)).status_code == 403


def test_borrower_cannot_see_another_borrowers_loan(client):
    product_id = create_product()
    alice = new_verified_borrower(client, 1)
    bob = new_verified_borrower(client, 2)

    loan = client.post(
        f"{API}/me/loans", json={"loan_product_id": product_id, "principal": "500.00"}, headers=auth(alice)
    )
    loan_id = loan.json()["id"]

    # Bob tries Alice's loan: "not found", as if it doesn't exist
    assert client.get(f"{API}/me/loans/{loan_id}", headers=auth(bob)).status_code == 404
    assert client.get(f"{API}/me/loans/{loan_id}/balance", headers=auth(bob)).status_code == 404


# ===== Loan rules =====


def test_unverified_borrower_cannot_apply(client):
    product_id = create_product()
    borrower = login(client, register_borrower(client, 1), BORROWER_PASSWORD)  # NOT verified
    response = client.post(
        f"{API}/me/loans", json={"loan_product_id": product_id, "principal": "500.00"}, headers=auth(borrower)
    )
    assert response.status_code >= 400
    assert "KYC verified" in response.json()["detail"]


def test_only_one_open_loan_at_a_time(client):
    product_id = create_product()
    borrower = new_verified_borrower(client, 1)
    body = {"loan_product_id": product_id, "principal": "500.00"}

    assert client.post(f"{API}/me/loans", json=body, headers=auth(borrower)).status_code == 201
    second = client.post(f"{API}/me/loans", json=body, headers=auth(borrower))
    assert second.status_code == 409


def test_full_loan_journey_with_separation_of_duties(client):
    admin = create_staff(client, "admin", "admin1")
    officer = create_staff(client, "officer", "officer1")
    borrower = new_verified_borrower(client, 1)
    product_id = create_product()

    # Borrower applies
    loan = client.post(
        f"{API}/me/loans", json={"loan_product_id": product_id, "principal": "1000.00"}, headers=auth(borrower)
    )
    assert loan.status_code == 201
    assert loan.json()["status"] == "pending"
    assert Decimal(loan.json()["total_repayable"]) == Decimal("1600.00")  # 1000 + 1000 × 5% × 12
    loan_id = loan.json()["id"]

    # An officer can't approve; an admin can
    assert client.post(f"{API}/loans/{loan_id}/approve", headers=auth(officer)).status_code == 403
    approved = client.post(f"{API}/loans/{loan_id}/approve", headers=auth(admin))
    assert approved.json()["status"] == "approved"

    # No pay-out before the borrower accepts the agreement
    too_early = client.post(
        f"{API}/loans/{loan_id}/disburse", json={"method": "cash", "reference": "RCPT-1"}, headers=auth(officer)
    )
    assert too_early.status_code == 409
    assert "agreement" in too_early.json()["detail"]

    # Borrower accepts the agreement
    accepted = client.post(
        f"{API}/me/loans/{loan_id}/agreement/accept", json={"accepted": True}, headers=auth(borrower)
    )
    assert accepted.json()["is_accepted"] is True

    # The admin who approved it can't pay it out (separation of duties)
    by_approver = client.post(
        f"{API}/loans/{loan_id}/disburse", json={"method": "cash", "reference": "RCPT-1"}, headers=auth(admin)
    )
    assert by_approver.status_code in (400, 403, 409)

    # The officer pays it out
    paid_out = client.post(
        f"{API}/loans/{loan_id}/disburse", json={"method": "cash", "reference": "RCPT-1"}, headers=auth(officer)
    )
    assert paid_out.json()["status"] == "active"

    # Full repayment closes the loan
    payment = client.post(
        f"{API}/loans/{loan_id}/repayments",
        json={"amount": "1600.00", "method": "cash", "reference": "PAY-1"},
        headers=auth(officer),
    )
    assert payment.status_code == 201

    balance = client.get(f"{API}/loans/{loan_id}/balance", headers=auth(officer)).json()
    assert Decimal(balance["balance"]) == Decimal("0.00")
    assert client.get(f"{API}/loans/{loan_id}", headers=auth(officer)).json()["status"] == "closed"


# ===== Repayment rules =====


def test_cannot_pay_more_than_the_balance(client):
    loan = make_active_loan(client)
    response = client.post(
        f"{API}/loans/{loan['loan_id']}/repayments",
        json={"amount": "2000.00", "method": "cash", "reference": "PAY-1"},
        headers=auth(loan["officer"]),
    )
    assert response.status_code == 422


def test_receipt_number_can_only_be_used_once(client):
    loan = make_active_loan(client)
    body = {"amount": "100.00", "method": "cash", "reference": "PAY-1"}
    url = f"{API}/loans/{loan['loan_id']}/repayments"

    assert client.post(url, json=body, headers=auth(loan["officer"])).status_code == 201
    assert client.post(url, json=body, headers=auth(loan["officer"])).status_code == 409


# ===== Borrower profile =====


def test_pending_borrower_can_edit_profile(client):
    borrower = login(client, register_borrower(client, 1), BORROWER_PASSWORD)  # still pending
    response = client.patch(f"{API}/me/profile", json={"phone": "0772222222"}, headers=auth(borrower))
    assert response.status_code == 200
    assert response.json()["phone"] == "0772222222"


def test_verified_borrower_cannot_edit_profile(client):
    borrower = new_verified_borrower(client, 1)
    response = client.patch(f"{API}/me/profile", json={"phone": "0772222222"}, headers=auth(borrower))
    assert response.status_code == 409