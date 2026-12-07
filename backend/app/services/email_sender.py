"""
Email sender service.
CRITICAL SAFETY: Only permits sending to EMAIL_TEST_RECIPIENT env var address.
Any attempt to send to another address returns HTTP 403.
"""
import smtplib
import ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from fastapi import HTTPException


def send_test_email(
    to_email: str,
    subject: str,
    body: str,
    smtp_host: str,
    smtp_port: int,
    smtp_user: str,
    smtp_password: str,
    email_test_recipient: str,
) -> dict:
    """
    Send a test email.

    SAFETY ENFORCEMENT:
    - If email_test_recipient is configured, to_email MUST equal it exactly.
    - If to_email != email_test_recipient, raises HTTP 403.
    - If SMTP is not configured, returns mock success response.

    Returns dict with keys: success (bool), message (str), recipient (str).
    """
    # -----------------------------------------------------------------------
    # SAFETY CHECK — enforced in backend regardless of frontend behaviour
    # -----------------------------------------------------------------------
    if email_test_recipient:
        if to_email.strip().lower() != email_test_recipient.strip().lower():
            raise HTTPException(
                status_code=403,
                detail=(
                    f"Test emails can only be sent to the configured test recipient: "
                    f"{email_test_recipient}. "
                    f"Attempted recipient '{to_email}' is not allowed."
                ),
            )

    # -----------------------------------------------------------------------
    # If SMTP not configured, return mock success
    # -----------------------------------------------------------------------
    if not smtp_user or not smtp_password:
        return {
            "success": True,
            "message": (
                "SMTP not configured — email was not actually sent. "
                "Set SMTP_USER, SMTP_PASSWORD (and optionally SMTP_HOST, SMTP_PORT) "
                "in your .env file to enable real sending."
            ),
            "recipient": to_email,
            "mock": True,
        }

    # -----------------------------------------------------------------------
    # Build MIME message
    # -----------------------------------------------------------------------
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = smtp_user
    msg["To"] = to_email

    # Plain text part
    text_part = MIMEText(body, "plain", "utf-8")

    # HTML part — simple formatting
    html_body = body.replace("\n", "<br>")
    html_content = f"""
    <html>
      <body style="font-family: Arial, sans-serif; font-size: 14px; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <p>{html_body}</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="font-size: 11px; color: #999;">
          This is a test email sent via the Proofr cold-email platform.
        </p>
      </body>
    </html>
    """
    html_part = MIMEText(html_content, "html", "utf-8")

    msg.attach(text_part)
    msg.attach(html_part)

    # -----------------------------------------------------------------------
    # Send via SMTP with STARTTLS
    # -----------------------------------------------------------------------
    try:
        context = ssl.create_default_context()
        with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.sendmail(smtp_user, to_email, msg.as_string())

        return {
            "success": True,
            "message": f"Email successfully sent to {to_email}",
            "recipient": to_email,
            "mock": False,
        }

    except smtplib.SMTPAuthenticationError:
        raise HTTPException(
            status_code=502,
            detail=(
                "SMTP authentication failed. "
                "Check your SMTP_USER and SMTP_PASSWORD. "
                "For Gmail, use an App Password (not your account password): "
                "https://support.google.com/accounts/answer/185833"
            ),
        )
    except smtplib.SMTPConnectError as e:
        raise HTTPException(
            status_code=502,
            detail=f"Could not connect to SMTP server {smtp_host}:{smtp_port}. Error: {e}",
        )
    except smtplib.SMTPException as e:
        raise HTTPException(
            status_code=502,
            detail=f"SMTP error while sending email: {e}",
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unexpected error sending email: {e}",
        )
