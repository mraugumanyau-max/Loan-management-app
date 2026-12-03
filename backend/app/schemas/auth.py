from pydantic import BaseModel, EmailStr, Field, field_validator


# What we send back after a successful login
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


# What a borrower SENDS to create their own account.
# There is no "role" field: the server always makes them a borrower.
class BorrowerRegister(BaseModel):
    first_name: str = Field(min_length=2, max_length=50)
    surname: str = Field(min_length=2, max_length=50)
    national_id: str = Field(min_length=5, max_length=20)
    phone: str = Field(min_length=7, max_length=20)
    email: EmailStr
    address: str = Field(min_length=2, max_length=255)
    employer: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        return value.lower()