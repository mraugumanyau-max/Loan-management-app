from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


# What an admin SENDS to create a product
class LoanProductCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=500)  # NEW
    monthly_interest_rate: Decimal = Field(ge=0, le=100, max_digits=5, decimal_places=2)
    term_months: int = Field(ge=1, le=60)
    min_amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    max_amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)

    @model_validator(mode="after")
    def check_amount_range(self):
        if self.min_amount > self.max_amount:
            raise ValueError("min_amount cannot be bigger than max_amount")
        return self


# What an admin MAY send to change a product (every field optional)
class LoanProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=500)  # NEW
    monthly_interest_rate: Decimal | None = Field(
        default=None, ge=0, le=100, max_digits=5, decimal_places=2
    )
    term_months: int | None = Field(default=None, ge=1, le=60)
    min_amount: Decimal | None = Field(
        default=None, gt=0, max_digits=12, decimal_places=2
    )
    max_amount: Decimal | None = Field(
        default=None, gt=0, max_digits=12, decimal_places=2
    )
    is_active: bool | None = None

    # Leaving a field out is fine; sending it as null is not.
    # "description" is NOT in this list: sending null for it clears the description.
    @field_validator(
        "name",
        "monthly_interest_rate",
        "term_months",
        "min_amount",
        "max_amount",
        "is_active",
    )
    @classmethod
    def cannot_be_null(cls, value):
        if value is None:
            raise ValueError("This field cannot be empty")
        return value


# What we SEND BACK
class LoanProductRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None  # NEW
    monthly_interest_rate: Decimal
    term_months: int
    min_amount: Decimal
    max_amount: Decimal
    is_active: bool
    created_at: datetime