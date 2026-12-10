from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


@dataclass
class OTPDispatchResult:
    success: bool
    provider_name: str
    is_sandbox: bool
    message: str
    sandbox_preview_code: Optional[str] = None


@dataclass
class KYCResult:
    provider_name: str
    provider_reference_id: str
    status: str  # pending | approved | rejected | manual_review
    liveness_passed: bool
    identity_match_score: float
    age_verified_18_plus: bool
    is_sandbox: bool
    reason: Optional[str] = None


@dataclass
class PaymentOrderResult:
    provider_name: str
    provider_order_id: str
    amount_inr: float
    currency: str
    is_sandbox: bool


@dataclass
class PaymentVerifyResult:
    success: bool
    provider_name: str
    provider_payment_id: str
    status: str  # paid | failed
    is_sandbox: bool


class OTPProvider(ABC):
    @abstractmethod
    def send_otp(self, identifier: str, channel: str, code: str, purpose: str = "signup") -> OTPDispatchResult:
        pass


class KYCProvider(ABC):
    @abstractmethod
    def submit_verification(
        self,
        user_id: int,
        document_type: str,
        id_last_four: str,
        liveness_confirmed: bool,
        age_years: int,
        simulate_outcome: Optional[str] = None,
    ) -> KYCResult:
        pass


class PaymentProvider(ABC):
    @abstractmethod
    def create_order(self, user_id: int, amount_inr: float, currency: str = "INR") -> PaymentOrderResult:
        pass

    @abstractmethod
    def verify_payment(
        self, order_id: str, simulate_outcome: Optional[str] = None
    ) -> PaymentVerifyResult:
        pass
