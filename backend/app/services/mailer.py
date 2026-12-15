import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import settings


class MailNotConfigured(RuntimeError):
    pass


def send_confirmation_email(to_email: str, link: str) -> None:
    if not (settings.SMTP_USER and settings.SMTP_PASSWORD and settings.SMTP_FROM):
        raise MailNotConfigured("SMTP is not configured (set SMTP_USER, SMTP_PASSWORD, SMTP_FROM in backend/.env)")

    msg = EmailMessage()
    msg["Subject"] = "Confirm your Visionix account"
    msg["From"] = settings.SMTP_FROM
    msg["To"] = to_email
    msg.set_content(
        "Welcome to Visionix.\n\n"
        "Confirm your email address to finish creating your account:\n"
        f"{link}\n\n"
        "This link expires in 24 hours. If you did not sign up, ignore this message."
    )

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        smtp.send_message(msg)
