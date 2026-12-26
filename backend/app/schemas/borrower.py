from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)

from app.utils.masking import mask_national_id


# What staff MAY send to update a borrower.
class BorrowerUpdate(BaseModel):
    first_name: str | None = Field(default=None, min_length=2, max_length=50)
    surname: str | None = Field(default=None, min_length=2, max_length=50)
    national_id: str | None = Field(default=None, min_length=5, max_length=20)
    phone: str | None = Field(default=None, min_length=7, max_length=20)
    email: EmailStr | None = None
    address: str | None = Field(default=None, min_length=2, max_length=255)
    employer: str | None = Field(default=None, min_length=2, max_length=100)

    @field_validator(
        "first_name",
        "surname",
        "national_id",
        "phone",
        "email",
        "address",
        "employer",
    )
    @classmethod
    def cannot_be_null(cls, value):
        if value is None:
            raise ValueError("This field cannot be empty")
        return value

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value):
        return value.lower() if value else value


# What staff send to verify or reject a borrower's KYC
class KycDecision(BaseModel):
    decision: Literal["verified", "rejected"]
    reason: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def reason_needed_for_rejection(self):
        if self.decision == "rejected" and not self.reason:
            raise ValueError("A reason is required when rejecting")
        return self


# FULL details for one borrower (their profile page). The national ID is NOT masked.
class BorrowerRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    surname: str
    national_id: str
    phone: str
    email: str
    address: str
    employer: str
    user_id: int
    kyc_status: str
    kyc_decided_by_id: int | None
    kyc_decided_at: datetime | None
    kyc_rejection_reason: str | None
    created_at: datetime


# NEW: a borrower IN A LIST. Only what a list needs, and the national ID MASKED.
class BorrowerListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    surname: str
    national_id: str  # masked, e.g. "63••••••••78"
    phone: str
    employer: str
    kyc_status: str
    created_at: datetime

    # Runs automatically whenever a BorrowerListItem is created
    @field_validator("national_id")
    @classmethod
    def mask_id(cls, value: str) -> str:
        return mask_national_id(value)


# One page of borrowers, plus how many match in total
class BorrowerPage(BaseModel):
    items: list[BorrowerListItem]  # CHANGED: masked list items
    total_count: int