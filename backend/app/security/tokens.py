from datetime import UTC, datetime, timedelta

import jwt

from app.config import settings


def create_access_token(user_id: int, role: str) -> str:
    # The token stops working after this time
    expire = datetime.now(UTC) + timedelta(minutes=settings.access_token_expire_minutes)

    # What we put inside the token (readable by anyone, so no secrets here!)
    payload = {
        "sub": str(user_id),  # "subject": who this token belongs to
        "role": role,
        "exp": expire,  # expiry time; pyjwt checks this automatically
    }

    # Sign it with our secret key
    return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)