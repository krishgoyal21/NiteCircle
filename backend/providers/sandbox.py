import uuid
from typing import Optional
from .base import (
    OTPProvider,
    OTPDispatchResult,
    KYCProvider,
    KYCResult,
    PaymentProvider,
    PaymentOrderResult,
    PaymentVerifyResult,
)


class SandboxOTPProvider(OTPProvider):
    """Clearly labeled sandbox OTP provider. Never claims live SMS/email gateway delivery."""

    def send_otp(self, identifier: str, channel: str, code: str, purpose: str = "signup") -> OTPDispatchResult:
        return OTPDispatchResult(
            success=True,
            provider_name="dev_otp_fallback",
            is_sandbox=True,
            message=(
                f"SMTP is not configured yet—use the local verification code below for {identifier}. "
                "Set SMTP_HOST, SMTP_USER, and SMTP_PASS in environment variables to deliver real emails."
            ),
            sandbox_preview_code=code,
        )


class SandboxKYCProvider(KYCProvider):
    """Clearly labeled sandbox KYC provider. Stores only masked references, never raw ID documents."""

    def submit_verification(
        self,
        user_id: int,
        document_type: str,
        id_last_four: str,
        liveness_confirmed: bool,
        age_years: int,
        simulate_outcome: Optional[str] = None,
    ) -> KYCResult:
        ref_id = f"SBX-KYC-{uuid.uuid4().hex[:10].upper()}"
        age_ok = age_years >= 18

        if not age_ok:
            return KYCResult(
                provider_name="sandbox_kyc_provider",
                provider_reference_id=ref_id,
                status="rejected",
                liveness_passed=liveness_confirmed,
                identity_match_score=0.0,
                age_verified_18_plus=False,
                is_sandbox=True,
                reason="Applicant does not meet the proposed 18+ minimum age requirement.",
            )

        if simulate_outcome in {"pending", "manual_review", "rejected", "approved"}:
            status = simulate_outcome
        elif not liveness_confirmed:
            status = "manual_review"
        else:
            status = "approved"

        score = 96.4 if status == "approved" else (74.0 if status == "manual_review" else 38.0)
        reason = None
        if status == "rejected":
            reason = "Sandbox simulation: document mismatch or low liveness confidence."
        elif status == "manual_review":
            reason = "Flagged for manual compliance review (liveness check incomplete or review requested)."

        return KYCResult(
            provider_name="sandbox_kyc_provider",
            provider_reference_id=ref_id,
            status=status,
            liveness_passed=liveness_confirmed,
            identity_match_score=score,
            age_verified_18_plus=age_ok,
            is_sandbox=True,
            reason=reason,
        )


class SandboxPaymentProvider(PaymentProvider):
    """Clearly labeled sandbox payment gateway abstraction for the ₹99 registration fee."""

    def create_order(self, user_id: int, amount_inr: float, currency: str = "INR") -> PaymentOrderResult:
        order_id = f"sbx_order_{uuid.uuid4().hex[:12]}"
        return PaymentOrderResult(
            provider_name="sandbox_payment_gateway",
            provider_order_id=order_id,
            amount_inr=amount_inr,
            currency=currency,
            is_sandbox=True,
        )

    def verify_payment(
        self, order_id: str, simulate_outcome: Optional[str] = None
    ) -> PaymentVerifyResult:
        payment_id = f"sbx_pay_{uuid.uuid4().hex[:12]}"
        if simulate_outcome == "failed":
            return PaymentVerifyResult(
                success=False,
                provider_name="sandbox_payment_gateway",
                provider_payment_id=payment_id,
                status="failed",
                is_sandbox=True,
            )
        return PaymentVerifyResult(
            success=True,
            provider_name="sandbox_payment_gateway",
            provider_payment_id=payment_id,
            status="paid",
            is_sandbox=True,
        )
