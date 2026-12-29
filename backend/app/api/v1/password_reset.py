from fastapi import APIRouter, BackgroundTasks, Depends, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.password_reset import ForgotPasswordRequest, MessageResponse, ResetPasswordRequest
from app.services.email import send_email
from app.services.password_reset import RESET_TOKEN_LIFETIME, request_password_reset, reset_password

router = APIRouter(prefix="/auth", tags=["Password reset"])

# The SAME answer whether or not the account exists
GENERIC_MESSAGE = (
    "If an account with that email exists, we've sent a link to reset the password. "
    f"The link expires in {int(RESET_TOKEN_LIFETIME.total_seconds() // 60)} minutes."
)


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    data: ForgotPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    link = request_password_reset(db, data.email, ip)

    if link:
        # Sent AFTER the response, so the timing is the same either way
        background_tasks.add_task(
            send_email,
            data.email,
            "Reset your password",
            "Hello,\n\n"
            "We received a request to reset the password for your loan account.\n"
            f"To choose a new password, open this link (valid for 30 minutes):\n\n{link}\n\n"
            "If you didn't ask for this, you can ignore this email. Your password stays the same.\n",
        )

    return MessageResponse(message=GENERIC_MESSAGE)


@router.post("/reset-password", response_model=MessageResponse)
def do_reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    reset_password(db, data.token, data.new_password)
    return MessageResponse(message="Your password has been changed. You can now log in with your new password.")