# Creates an admin account from the terminal.
# Run from the backend folder:  python create_admin.py
# The tables must already exist: run  alembic upgrade head  first.
from getpass import getpass

from sqlalchemy import select

from app.database import SessionLocal
from app.models import User
from app.security.passwords import hash_password


def main():
    full_name = input("Full name: ").strip()
    username = input("Username: ").strip().lower()

    # getpass hides the password while you type
    password = getpass("Password (at least 8 characters): ")
    if len(password) < 8:
        print("Password is too short. Nothing was created.")
        return

    confirm = getpass("Type the password again: ")
    if password != confirm:
        print("Passwords don't match. Nothing was created.")
        return

    with SessionLocal() as db:
        taken = db.scalar(select(User).where(User.username == username))
        if taken:
            print(f"The username '{username}' is already taken.")
            return

        admin = User(
            full_name=full_name,
            username=username,
            password_hash=hash_password(password),
            role="admin",
        )
        db.add(admin)
        db.commit()

    print(f"Admin '{username}' created successfully.")


if __name__ == "__main__":
    main()