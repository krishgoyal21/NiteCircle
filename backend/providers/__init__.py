import smtplib
from email.message import EmailMessage
from typing import Optional
from flask import current_app
from .base import OTPProvider, OTPDispatchResult
from .sandbox import SandboxOTPProvider
from .sandbox import SandboxKYCProvider, SandboxPaymentProvider


def send_smtp_email(
    recipient: str,
    subject: str,
    text_body: str,
    html_body: str,
    attachments: Optional[list[tuple[str, bytes, str]]] = None,
) -> tuple[bool, str, bool]:
    """Send an email via configured SMTP with optional attachments. Returns (sent, message, smtp_configured)."""
    host = current_app.config.get("SMTP_HOST", "")
    port = int(current_app.config.get("SMTP_PORT", 587))
    user = current_app.config.get("SMTP_USER", "")
    password = current_app.config.get("SMTP_PASS", "")
    sender = current_app.config.get("SMTP_FROM", user or "noreply@nightgo.in")
    use_tls = bool(current_app.config.get("SMTP_USE_TLS", True))

    if not host or not user or not password:
        return False, "SMTP credentials not configured.", False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = sender
    msg["To"] = recipient
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    if attachments:
        for filename, file_bytes, mime_type in attachments:
            if not file_bytes:
                continue
            mime = mime_type or "application/octet-stream"
            maintype, _, subtype = mime.partition("/")
            msg.add_attachment(
                file_bytes,
                maintype=maintype or "application",
                subtype=subtype or "octet-stream",
                filename=filename or "attachment.bin",
            )

    try:
        if port == 465:
            with smtplib.SMTP_SSL(host, port, timeout=15) as server:
                server.login(user, password)
                server.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=15) as server:
                if use_tls:
                    server.starttls()
                server.login(user, password)
                server.send_message(msg)
        return True, f"Email delivered to {recipient}.", True
    except Exception as exc:
        return False, f"Failed to send email via SMTP: {str(exc)}", True


class SMTPEmailOTPProvider(OTPProvider):
    """Sends real transactional OTP emails via configurable SMTP (Gmail, Brevo, Resend, SendGrid, etc.)."""

    def send_otp(self, identifier: str, channel: str, code: str, purpose: str = "signup") -> OTPDispatchResult:
        is_reset = purpose == "password_reset"
        subject = (
            "NIGHT GO – Password Reset Verification Code"
            if is_reset
            else "NIGHT GO – Verify Your Email Address"
        )
        heading = "Reset Your Password" if is_reset else "Verify Your Email"
        intro = (
            "Use the 6-digit verification code below to reset your NIGHT GO password:"
            if is_reset
            else "Welcome to NIGHT GO! Use the 6-digit code below to verify your email address:"
        )
        text_body = (
            f"{heading}\n\n{intro}\n\nVerification Code: {code}\n\n"
            "This code expires in 10 minutes. If you did not request this, ignore this email."
        )
        html_body = f"""
            <div style="font-family:Arial,sans-serif;background:#09090D;color:#FFFFFF;padding:32px;border-radius:16px;max-width:520px;margin:auto;border:1px solid #2A2538;">
              <h2 style="margin:0 0 8px;color:#C084FC;">NIGHT GO · Delhi NCR</h2>
              <h3 style="margin:0 0 16px;color:#FFFFFF;">{heading}</h3>
              <p style="color:#A6A3AF;font-size:14px;line-height:1.5;">{intro}</p>
              <div style="margin:24px 0;padding:18px;text-align:center;background:#191620;border:1px solid #A855F7;border-radius:12px;">
                <span style="font-size:28px;font-weight:800;letter-spacing:6px;color:#FFFFFF;font-family:monospace;">{code}</span>
              </div>
              <p style="color:#A6A3AF;font-size:12px;">Expires in 10 minutes. Never share this code with anyone.</p>
            </div>
        """
        sent, msg, configured = send_smtp_email(identifier, subject, text_body, html_body)
        if not configured:
            return OTPDispatchResult(
                success=False,
                provider_name="smtp_unconfigured",
                is_sandbox=True,
                message=msg,
            )
        if sent:
            return OTPDispatchResult(
                success=True,
                provider_name="smtp_email",
                is_sandbox=False,
                message=f"Verification OTP sent to {identifier}. Please check your inbox and spam folder.",
                sandbox_preview_code=None,
            )
        return OTPDispatchResult(
            success=False,
            provider_name="smtp_email_error",
            is_sandbox=False,
            message=msg,
            sandbox_preview_code=None,
        )


def get_otp_provider(channel: str = "email"):
    provider_key = current_app.config.get("OTP_PROVIDER", "auto")
    has_smtp = bool(
        current_app.config.get("SMTP_HOST")
        and current_app.config.get("SMTP_USER")
        and current_app.config.get("SMTP_PASS")
    )
    if provider_key == "smtp" or (provider_key == "auto" and channel in {"email", "password_reset"} and has_smtp):
        return SMTPEmailOTPProvider()
    return SandboxOTPProvider()


def get_kyc_provider():
    return SandboxKYCProvider()


def get_payment_provider():
    provider_key = current_app.config.get("PAYMENT_PROVIDER", "auto")
    has_rzp = bool(
        current_app.config.get("RAZORPAY_KEY_ID")
        and current_app.config.get("RAZORPAY_KEY_SECRET")
    )
    if provider_key == "razorpay" or (provider_key == "auto" and has_rzp):
        from .sandbox import RazorpayPaymentProvider
        return RazorpayPaymentProvider()
    return SandboxPaymentProvider()
