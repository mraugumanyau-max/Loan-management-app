from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


# What an admin SENDS to create a staff account
class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)

    # Only letters, numbers, dots and underscores. No spaces.
    username: str = Field(min_length=3, max_length=50, pattern=r"^[A-Za-z0-9._]+$")

    # max_length stops someone sending a huge "password" to slow the server down
    password: str = Field(min_length=8, max_length=128)

    # Literal means ONLY these exact values are allowed
    role: Literal["admin", "officer"] = "officer"

    # Store usernames in lowercase, same as create_admin.py and login
    @field_validator("username")
    @classmethod
    def make_lowercase(cls, value: str) -> str:
        return value.lower()


# What we send back about a user. There is no password here, on purpose.
class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    username: str
    role: str
    is_active: bool
    created_at: datetime