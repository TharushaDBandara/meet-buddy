import logging
from functools import lru_cache

from fastapi_mail import FastMail, MessageSchema, MessageType, ConnectionConfig
from app.config import settings

logger = logging.getLogger(__name__)


@lru_cache()
def _get_fastmail() -> FastMail | None:
    """Build and cache the FastMail client. Returns None when MAIL_FROM is unconfigured."""
    if not settings.MAIL_FROM or "@" not in settings.MAIL_FROM:
        logger.warning("Email not configured – outbound emails are disabled.")
        return None
    try:
        config = ConnectionConfig(
            MAIL_USERNAME=settings.MAIL_USERNAME,
            MAIL_PASSWORD=settings.MAIL_PASSWORD,
            MAIL_FROM=settings.MAIL_FROM,
            MAIL_PORT=settings.MAIL_PORT,
            MAIL_SERVER=settings.MAIL_SERVER,
            MAIL_FROM_NAME=settings.MAIL_FROM_NAME,
            MAIL_STARTTLS=True,
            MAIL_SSL_TLS=False,
            USE_CREDENTIALS=True,
            VALIDATE_CERTS=True,
        )
        return FastMail(config)
    except Exception as exc:
        logger.error("Failed to initialize email client: %s", exc)
        return None


async def send_email(subject: str, recipients: list[str], body: str) -> None:
    """Send a plain-text email. Silently logs on failure so the app keeps running."""
    fastmail = _get_fastmail()
    if fastmail is None:
        logger.info("Email skipped (not configured): %s -> %s", subject, recipients)
        return
    try:
        message = MessageSchema(
            subject=subject,
            recipients=recipients,
            body=body,
            subtype=MessageType.plain,
        )
        await fastmail.send_message(message)
    except Exception as exc:
        logger.error("Failed to send email to %s: %s", recipients, exc)


async def send_welcome_email(name: str, email: str, password: str) -> None:
    body = (
        f"Hello {name},\n\n"
        f"Your MeetBuddy account has been approved!\n\n"
        f"Login Details:\n"
        f"  Email: {email}\n"
        f"  Password: {password}\n\n"
        f"Please log in at {settings.FRONTEND_URL} and change your password.\n\n"
        f"Best regards,\nThe MeetBuddy Team"
    )
    await send_email("Welcome to MeetBuddy – Account Approved", [email], body)


async def send_rejection_email(name: str, email: str) -> None:
    body = (
        f"Hello {name},\n\n"
        f"We're sorry to inform you that your MeetBuddy registration has not been approved at this time.\n\n"
        f"If you believe this is a mistake, please contact the administrator.\n\n"
        f"Best regards,\nThe MeetBuddy Team"
    )
    await send_email("MeetBuddy Registration Update", [email], body)


async def send_event_reminder_email(name: str, email: str, event_title: str, event_date: str) -> None:
    body = (
        f"Hello {name},\n\n"
        f"This is a friendly reminder that you have RSVP'd 'Going' to:\n\n"
        f"  Event: {event_title}\n"
        f"  Date: {event_date}\n\n"
        f"Are you still planning to attend? If not, please update your RSVP at {settings.FRONTEND_URL} "
        f"so someone on the waitlist can take your spot.\n\n"
        f"Best regards,\nThe MeetBuddy Team"
    )
    await send_email(f"Reminder: Are you still attending {event_title}?", [email], body)


async def send_waitlist_promotion_email(name: str, email: str, event_title: str, event_date: str) -> None:
    body = (
        f"Hello {name},\n\n"
        f"Great news! A spot has opened up and you have been moved from the waitlist to 'Going' for:\n\n"
        f"  Event: {event_title}\n"
        f"  Date: {event_date}\n\n"
        f"Please log in at {settings.FRONTEND_URL} to view your QR code for event check-in.\n\n"
        f"Best regards,\nThe MeetBuddy Team"
    )
    await send_email(f"You're In! Spot confirmed for {event_title}", [email], body)
