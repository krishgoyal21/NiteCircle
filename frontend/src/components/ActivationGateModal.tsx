import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ShieldCheck,
  CreditCard,
  Award,
  CheckCircle2,
  Lock,
  Sparkles,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { openRazorpayCheckout } from "../utils/razorpay";
import { Badge } from "./Badge";
import { KycVerificationForm } from "./KycVerificationForm";

export const ActivationGateModal: React.FC<{
  open: boolean;
  actionLabel?: string;
  onClose: () => void;
  onActivated: () => Promise<void> | void;
}> = ({ open, actionLabel = "Join This Group", onClose, onActivated }) => {
  const { user, refreshUser } = useAuth();
  const [payMethod, setPayMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showReupload, setShowReupload] = useState(false);

  if (!open) return null;

  const needsOtp = user && !user.otp_verified;
  const needsKyc = user && user.verification_status !== "approved";
  const isUnderReview = user?.verification_status === "manual_review" || user?.verification_status === "pending";
  const needsPay = user && user.payment_status !== "paid";

  const handlePay99 = async () => {
    setError("");
    setLoading(true);
    try {
      const ord = await apiRequest<{ payment: any; razorpay_key_id?: string | null }>(
        "/auth/payment/order",
        { method: "POST" }
      );
      let verifyBody: any = {
        provider_order_id: ord.payment.provider_order_id,
      };
      if (ord.razorpay_key_id && !ord.payment.provider_order_id.startsWith("sbx_")) {
        const rzpRes = await openRazorpayCheckout({
          keyId: ord.razorpay_key_id,
          orderId: ord.payment.provider_order_id,
          amountInr: ord.payment.amount_inr || 99,
          userName: user?.full_name,
          userEmail: user?.email,
          userPhone: user?.phone,
        });
        verifyBody = {
          provider_order_id: ord.payment.provider_order_id,
          razorpay_payment_id: rzpRes.razorpay_payment_id,
          razorpay_signature: rzpRes.razorpay_signature,
        };
      }
      await apiRequest("/auth/payment/verify", {
        method: "POST",
        body: JSON.stringify(verifyBody),
      });
      await refreshUser();
      await onActivated();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/80 p-3 sm:p-5"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          onClick={(e) => e.stopPropagation()}
          className="nc-card-elevated my-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto p-5 sm:p-7"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Badge variant="violet" icon="sparkles">
                Monthly Member Activation
              </Badge>
              <h3 className="mt-2.5 text-xl font-extrabold text-white">
                Unlock Group Access · ₹99/mo
              </h3>
              <p className="mt-1 text-xs text-slate-300">
                Exploring plans & places is always free. A ₹99/month membership fee + verification
                applies only when you join or create a group.
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <Award className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>
              <strong>Earn ₹29.70 back:</strong> Reach 10 eligible members in your first group to
              receive ₹29.70 promotional cashback automatically.
            </span>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {!user ? (
            <div className="mt-6 space-y-3 text-center">
              <p className="text-xs text-slate-400">
                Sign in or create a free account in 30 seconds to {actionLabel.toLowerCase()}.
              </p>
              <div className="flex gap-3">
                <Link to="/login" className="nc-btn-secondary flex-1 text-xs">
                  Sign In
                </Link>
                <Link to="/register" className="nc-btn-primary flex-1 text-xs">
                  Create Free Account
                </Link>
              </div>
            </div>
          ) : needsOtp ? (
            <div className="mt-6 space-y-3 text-center">
              <p className="text-xs text-amber-200">
                Please verify your email OTP first before unlocking group participation.
              </p>
              <Link to="/otp-verify" className="nc-btn-primary w-full text-xs">
                Verify Email OTP →
              </Link>
            </div>
          ) : needsKyc && (!isUnderReview || showReupload) ? (
            <div className="mt-5 max-h-[65vh] space-y-3 overflow-y-auto pr-1">
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Step 1: ID Document &amp; Face Verification
                </span>
                {isUnderReview && (
                  <button
                    type="button"
                    onClick={() => setShowReupload(false)}
                    className="text-[11px] font-medium text-[#C084FC] hover:underline"
                  >
                    Cancel Re-upload
                  </button>
                )}
              </div>
              <KycVerificationForm
                compact
                submitLabel="Submit Docs & Face Verification"
                onSuccess={async (res) => {
                  setShowReupload(false);
                  if (res?.verification?.status === "approved" && !needsPay) {
                    await onActivated();
                    onClose();
                  }
                }}
              />
            </div>
          ) : needsPay ? (
            <div className="mt-5 space-y-4">
              {isUnderReview && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <div className="font-bold">Verification Under Team Review</div>
                  <div className="mt-1 text-[11px] leading-relaxed">
                    Your ID document and face photo have been saved and shared with{" "}
                    <strong>nightgo.info@gmail.com</strong>. You can complete your ₹99/mo pass now
                    or{" "}
                    <button
                      type="button"
                      onClick={() => setShowReupload(true)}
                      className="font-semibold underline"
                    >
                      re-upload files
                    </button>
                    .
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-violet-400" />
                  Pay ₹99/mo Group Pass
                </span>
                <span className={`inline-flex items-center gap-1 ${isUnderReview ? "text-amber-300" : "text-emerald-300"}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> {isUnderReview ? "Docs Submitted" : "KYC Verified"}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  ["upi", "UPI / QR"],
                  ["card", "Card"],
                  ["netbanking", "NetBanking"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPayMethod(id as any)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      payMethod === id
                        ? "border-violet-400 bg-violet-500/20 text-white"
                        : "border-white/10 bg-[#080C1A] text-slate-400 hover:border-white/25"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                onClick={handlePay99}
                disabled={loading}
                className="nc-btn-primary w-full py-3"
              >
                <Lock className="h-4 w-4" />
                {loading ? "Activating..." : `Pay ₹99 & ${actionLabel}`}
              </button>
            </div>
          ) : isUnderReview ? (
            <div className="mt-5 space-y-3">
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
                <div className="font-bold">Verification Under Team Review</div>
                <p className="mt-1 text-[11px] leading-relaxed">
                  Your ₹99/mo pass is active and your ID document + live face photo have been saved
                  and shared with <strong>nightgo.info@gmail.com</strong>. Once an admin approves
                  your verification, group joining unlocks automatically.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowReupload(true)}
                  className="nc-btn-secondary flex-1 text-xs"
                >
                  Re-upload Docs / Face
                </button>
                <Link to="/verification-status" onClick={onClose} className="nc-btn-primary flex-1 text-xs">
                  View Status
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-6 text-center">
              <button
                onClick={async () => {
                  await onActivated();
                  onClose();
                }}
                className="nc-btn-primary w-full"
              >
                {actionLabel}
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
