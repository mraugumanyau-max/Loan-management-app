import re

from pydantic import BaseModel, EmailStr, Field, field_validator

PHONE_PATTERN = re.compile(r"^\+?[0-9 ]{7,20}$")


# What a borrower may send to update their own details.
# Every field is optional: only the ones sent are changed.
class MyProfileUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    surname: str | None = Field(default=None, min_length=1, max_length=100)
    national_id: str | None = Field(default=None, min_length=5, max_length=30)
    phone: str | None = Field(default=None, min_length=7, max_length=20)
    email: EmailStr | None = None
    address: str | None = Field(default=None, min_length=3, max_length=255)
    employer: str | None = Field(default=None, min_length=2, max_length=255)

    # Needed only when changing the email (the login name)
    current_password: str | None = Field(default=None, max_length=128)

    # Remove spaces at the start and end BEFORE checking lengths
    @field_validator("first_name", "surname", "phone", "address", "employer", mode="before")
    @classmethod
    def strip_text(cls, value):
        return value.strip() if isinstance(value, str) else value

    # National IDs: no spaces, capital letters (e.g. "63-123456 a 47" → "63-123456A47")
    @field_validator("national_id", mode="before")
    @classmethod
    def clean_national_id(cls, value):
        return value.replace(" ", "").upper() if isinstance(value, str) else value

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value):
        if value is not None and not PHONE_PATTERN.match(value):
            raise ValueError("Phone number can only contain digits, spaces and a leading +.")
        return value

    # Emails are stored in lowercase, so "Tatenda@Mail.com" and "tatenda@mail.com" are the same
    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value):
        return str(value).lower() if value is not None else value