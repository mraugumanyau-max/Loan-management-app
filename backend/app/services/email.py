import logging
import smtplib
from email.message import EmailMessage

from app.config import settings

logger = logging.getLogger("app.email")


def send_email(to: str, subject: str, body: str) -> None:
    """Send a plain-text email.

    No SMTP server configured:
      - in DEBUG (development): print the email in the terminal, so you can test
      - otherwise: log an error (never print a reset link in production logs)
    """
    if not settings.smtp_host:
        if settings.debug:
            logger.warning(
                "\n===== EMAIL (not sent: no SMTP configured) =====\n"
                "To: %s\nSubject: %s\n\n%s\n================================================",
                to,
                subject,
                body,
            )
        else:
            logger.error("Email to %s NOT sent: SMTP is not configured.", to)
        return

    message = EmailMessage()
    message["From"] = settings.smtp_from
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            server.starttls()  # encrypt the connection to the email server
            if settings.smtp_username:
                server.login(settings.smtp_username, settings.smtp_password or "")
            server.send_message(message)
    except Exception:
        # Runs in the background: log it instead of crashing
        logger.exception("Failed to send email to %s", to)