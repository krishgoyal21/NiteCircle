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

export const ActivationGateModal: React.FC<{
  open: boolean;
  actionLabel?: string;
  onClose: () => void;
  onActivated: () => Promise<void> | void;
}> = ({ open, actionLabel = "Join This Group", onClose, onActivated }) => {
  const { user, refreshUser } = useAuth();
  const [docType, setDocType] = useState("AADHAAR_REF");
  const [lastFour, setLastFour] = useState("");
  const [liveness, setLiveness] = useState(true);
  const [payMethod, setPayMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const needsOtp = user && !user.otp_verified;
  const needsKyc = user && user.verification_status !== "approved";
  const needsPay = user && user.payment_status !== "paid";

  const handleKycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/kyc/submit", {
        method: "POST",
        body: JSON.stringify({
          document_type: docType,
          id_last_four: lastFour,
          liveness_confirmed: liveness,
        }),
      });
      await refreshUser();
      if (!needsPay) {
        await onActivated();
        onClose();
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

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
        className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 10 }}
          transition={{ type: "spring", stiffness: 360, damping: 26 }}
          onClick={(e) => e.stopPropagation()}
          className="nc-card-elevated w-full max-w-lg p-6 sm:p-7"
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
                <Link to="/register" className="nc-btn-primary nc-shimmer flex-1 text-xs">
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
          ) : needsKyc ? (
            <form onSubmit={handleKycSubmit} className="mt-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Step 1: Quick Identity Verification
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="nc-input text-xs"
                >
                  <option value="AADHAAR_REF">Aadhaar Reference (Masked)</option>
                  <option value="PAN_REF">PAN Reference (Masked)</option>
                  <option value="DL_REF">Driving Licence Reference</option>
                  <option value="PASSPORT_REF">Passport Reference</option>
                </select>
                <input
                  required
                  minLength={4}
                  maxLength={4}
                  value={lastFour}
                  onChange={(e) => setLastFour(e.target.value)}
                  placeholder="Last 4 digits (e.g. 4821)"
                  className="nc-input font-mono text-xs"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={liveness}
                  onChange={(e) => setLiveness(e.target.checked)}
                />
                Confirm live selfie / liveness identity match
              </label>
              <button type="submit" disabled={loading} className="nc-btn-primary nc-shimmer w-full py-3">
                {loading ? "Verifying..." : "Verify Identity & Continue to ₹99"}
              </button>
            </form>
          ) : needsPay ? (
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-violet-400" />
                  Pay ₹99/mo Group Pass
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> KYC Verified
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
                className="nc-btn-primary nc-shimmer w-full py-3"
              >
                <Lock className="h-4 w-4" />
                {loading ? "Activating..." : `Pay ₹99 & ${actionLabel}`}
              </button>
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
