from datetime import datetime

from pydantic import BaseModel, field_validator


# What the borrower (or staff) sends to accept
class AgreementAccept(BaseModel):
    accepted: bool

    @field_validator("accepted")
    @classmethod
    def must_be_ticked(cls, value: bool) -> bool:
        if value is not True:
            raise ValueError("You must tick the box to accept the agreement.")
        return value


# A loan's agreement: the text, and whether it has been accepted
class AgreementRead(BaseModel):
    loan_id: int
    version: str
    terms_text: str
    is_accepted: bool
    accepted_at: datetime | None
    method: str | None  # "online" or "in_office"
    accepted_by_id: int | None
    can_accept: bool  # True only for approved loans not yet accepted