# Creates an admin account from the terminal.
# Run from the backend folder:  python create_admin.py
from getpass import getpass

from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import User
from app.security.passwords import hash_password


def main():
    # Make sure the users table exists
    Base.metadata.create_all(bind=engine)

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

    # "with" closes the database session automatically when we're done
    with SessionLocal() as db:
        taken = db.scalar(select(User).where(User.username == username))
        if taken:
            print(f"The username '{username}' is already taken.")
            return

        admin = User(
            full_name=full_name,
            username=username,
            password_hash=hash_password(password),  # store the hash, never the password
            role="admin",
        )
        db.add(admin)
        db.commit()

    print(f"Admin '{username}' created successfully.")


# Only run main() when this file is run directly (not when it's imported)
if __name__ == "__main__":
    main()