from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# A person who can LOG IN: staff (admin/officer) or a borrower
class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(100))

    # Staff log in with a username, borrowers log in with their email.
    # Both are stored here, so it's long enough for an email address.
    username: Mapped[str] = mapped_column(String(255), unique=True, index=True)

    # The HASH of the password, never the real password
    password_hash: Mapped[str] = mapped_column(String(255))

    # "admin", "officer" or "borrower"
    role: Mapped[str] = mapped_column(String(20), default="officer")

    # Lets an admin block someone without deleting them
    is_active: Mapped[bool] = mapped_column(default=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )