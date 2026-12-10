import smtplib
from email.message import EmailMessage
from flask import current_app
from .base import OTPProvider, OTPDispatchResult
from .sandbox import SandboxOTPProvider
from .sandbox import SandboxKYCProvider, SandboxPaymentProvider


class SMTPEmailOTPProvider(OTPProvider):
    """Sends real transactional OTP emails via configurable SMTP (Gmail, Brevo, Resend, SendGrid, etc.)."""

    def send_otp(self, identifier: str, channel: str, code: str, purpose: str = "signup") -> OTPDispatchResult:
        host = current_app.config.get("SMTP_HOST", "")
        port = int(current_app.config.get("SMTP_PORT", 587))
        user = current_app.config.get("SMTP_USER", "")
        password = current_app.config.get("SMTP_PASS", "")
        sender = current_app.config.get("SMTP_FROM", user or "noreply@nitecircle.in")
        use_tls = bool(current_app.config.get("SMTP_USE_TLS", True))

        if not host or not user or not password:
            return OTPDispatchResult(
                success=False,
                provider_name="smtp_unconfigured",
                is_sandbox=True,
                message="SMTP credentials not configured.",
            )

        is_reset = purpose == "password_reset"
        subject = (
            "NiteCircle – Password Reset Verification Code"
            if is_reset
            else "NiteCircle – Verify Your Email Address"
        )
        heading = "Reset Your Password" if is_reset else "Verify Your Email"
        intro = (
            "Use the 6-digit verification code below to reset your NiteCircle password:"
            if is_reset
            else "Welcome to NiteCircle! Use the 6-digit code below to verify your email address:"
        )

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender
        msg["To"] = identifier
        msg.set_content(
            f"{heading}\n\n{intro}\n\nVerification Code: {code}\n\n"
            "This code expires in 10 minutes. If you did not request this, ignore this email."
        )
        msg.add_alternative(
            f"""
            <div style="font-family:Arial,sans-serif;background:#070B19;color:#F8FAFC;padding:32px;border-radius:16px;max-width:520px;margin:auto;border:1px solid #334155;">
              <h2 style="margin:0 0 8px;color:#C4B5FD;">NiteCircle · Delhi NCR</h2>
              <h3 style="margin:0 0 16px;color:#FFFFFF;">{heading}</h3>
              <p style="color:#CBD5E1;font-size:14px;line-height:1.5;">{intro}</p>
              <div style="margin:24px 0;padding:18px;text-align:center;background:#111834;border:1px solid #8B5CF6;border-radius:12px;">
                <span style="font-size:28px;font-weight:800;letter-spacing:6px;color:#FFFFFF;font-family:monospace;">{code}</span>
              </div>
              <p style="color:#94A3B8;font-size:12px;">Expires in 10 minutes. Never share this code with anyone.</p>
            </div>
            """,
            subtype="html",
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
            return OTPDispatchResult(
                success=True,
                provider_name="smtp_email",
                is_sandbox=False,
                message=f"Verification OTP sent to {identifier}. Please check your inbox and spam folder.",
                sandbox_preview_code=None,
            )
        except Exception as exc:
            return OTPDispatchResult(
                success=False,
                provider_name="smtp_email_error",
                is_sandbox=False,
                message=f"Failed to send email via SMTP: {str(exc)}",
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
    return SandboxPaymentProvider()
