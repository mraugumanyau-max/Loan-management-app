import re

from tests.helpers import API, BORROWER_PASSWORD, register_borrower

NEW_PASSWORD = "N3w!Passw0rd"


def catch_emails(monkeypatch) -> list:
    """Instead of sending emails, keep their text in a list."""
    sent = []
    monkeypatch.setattr(
        "app.api.v1.password_reset.send_email",
        lambda to, subject, body: sent.append(body),
    )
    return sent


def token_from(email_body: str) -> str:
    return re.search(r"token=([\w-]+)", email_body).group(1)


def test_same_answer_for_unknown_email(client, monkeypatch):
    sent = catch_emails(monkeypatch)
    known = register_borrower(client, 1)

    unknown_reply = client.post(f"{API}/auth/forgot-password", json={"email": "nobody@example.com"})
    known_reply = client.post(f"{API}/auth/forgot-password", json={"email": known})

    assert unknown_reply.status_code == known_reply.status_code == 200
    assert unknown_reply.json() == known_reply.json()  # nothing reveals who has an account
    assert len(sent) == 1  # but only the real account got an email


def test_full_reset_and_link_works_only_once(client, monkeypatch):
    sent = catch_emails(monkeypatch)
    email = register_borrower(client, 1)

    client.post(f"{API}/auth/forgot-password", json={"email": email})
    token = token_from(sent[0])

    reset = client.post(f"{API}/auth/reset-password", json={"token": token, "new_password": NEW_PASSWORD})
    assert reset.status_code == 200

    # New password works, old one doesn't
    assert client.post(f"{API}/auth/login", data={"username": email, "password": NEW_PASSWORD}).status_code == 200
    assert client.post(f"{API}/auth/login", data={"username": email, "password": BORROWER_PASSWORD}).status_code == 401

    # The same link can't be used twice
    again = client.post(f"{API}/auth/reset-password", json={"token": token, "new_password": "Another!Pass1"})
    assert again.status_code == 400


def test_new_link_cancels_the_old_one(client, monkeypatch):
    sent = catch_emails(monkeypatch)
    email = register_borrower(client, 1)

    client.post(f"{API}/auth/forgot-password", json={"email": email})
    client.post(f"{API}/auth/forgot-password", json={"email": email})
    old_token, new_token = token_from(sent[0]), token_from(sent[1])

    old = client.post(f"{API}/auth/reset-password", json={"token": old_token, "new_password": NEW_PASSWORD})
    assert old.status_code == 400  # cancelled
    new = client.post(f"{API}/auth/reset-password", json={"token": new_token, "new_password": NEW_PASSWORD})
    assert new.status_code == 200