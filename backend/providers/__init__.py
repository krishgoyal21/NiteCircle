from flask import current_app
from .sandbox import SandboxOTPProvider, SandboxKYCProvider, SandboxPaymentProvider


def get_otp_provider():
    provider_key = current_app.config.get("OTP_PROVIDER", "sandbox")
    if provider_key == "sandbox":
        return SandboxOTPProvider()
    return SandboxOTPProvider()


def get_kyc_provider():
    provider_key = current_app.config.get("KYC_PROVIDER", "sandbox")
    if provider_key == "sandbox":
        return SandboxKYCProvider()
    return SandboxKYCProvider()


def get_payment_provider():
    provider_key = current_app.config.get("PAYMENT_PROVIDER", "sandbox")
    if provider_key == "sandbox":
        return SandboxPaymentProvider()
    return SandboxPaymentProvider()
