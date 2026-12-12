import React, { useEffect, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Smartphone,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Lock,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { openRazorpayCheckout } from "../utils/razorpay";
import { Badge } from "../components/Badge";

export const OtpVerifyPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const initialDelivery = (location.state as any)?.otpDelivery || null;

  const [channel, setChannel] = useState<"email" | "sms">("email");
  const [code, setCode] = useState(
    initialDelivery?.is_sandbox && initialDelivery?.sandbox_otp_preview
      ? initialDelivery.sandbox_otp_preview
      : ""
  );
  const [statusMsg, setStatusMsg] = useState(initialDelivery?.message || "");
  const [devPreview, setDevPreview] = useState(
    initialDelivery?.is_sandbox ? initialDelivery?.sandbox_otp_preview || "" : ""
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const identifier = channel === "email" ? user?.email || "" : user?.phone || "";

  const sendOtp = async () => {
    if (!identifier) return;
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<any>("/auth/otp/send", {
        method: "POST",
        body: JSON.stringify({ identifier, channel }),
      });
      setStatusMsg(res.message);
      if (res.is_sandbox && res.sandbox_otp_preview) {
        setDevPreview(res.sandbox_otp_preview);
        setCode(res.sandbox_otp_preview);
      } else {
        setDevPreview("");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ identifier, code }),
      });
      await refreshUser();
      navigate("/home");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="nc-card-elevated p-7"
      >
        <div className="flex items-center justify-between">
          <Badge variant="violet" icon="shield">
            Step 2 of 4 · OTP Verification
          </Badge>
          <Smartphone className="h-5 w-5 text-violet-400" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-white">
          Mobile & Email OTP Verification
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Confirm ownership of your mobile number or email to secure your NIGHT GO account.
        </p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setChannel("email")}
            className={`flex-1 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
              channel === "email"
                ? "border-violet-500 bg-violet-500/20 text-white"
                : "border-white/10 bg-[#080C1A] text-slate-400 hover:border-white/25"
            }`}
          >
            Email ({user?.email || "Not set"})
          </button>
          <button
            type="button"
            onClick={() => setChannel("sms")}
            className={`flex-1 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
              channel === "sms"
                ? "border-violet-500 bg-violet-500/20 text-white"
                : "border-white/10 bg-[#080C1A] text-slate-400 hover:border-white/25"
            }`}
          >
            Mobile ({user?.phone || "Not set"})
          </button>
        </div>

        <button
          type="button"
          onClick={sendOtp}
          disabled={loading || !identifier}
          className="nc-btn-secondary mt-4 w-full"
        >
          {statusMsg ? `Resend ${channel.toUpperCase()} OTP` : `Send 6-Digit ${channel.toUpperCase()} OTP`}
        </button>

        {statusMsg && (
          <div className="mt-4 rounded-xl border border-blue-500/35 bg-blue-500/10 p-3 text-xs text-blue-200">
            <div>{statusMsg}</div>
            {devPreview && (
              <div className="mt-1 font-mono font-bold text-emerald-300">
                Dev Code: {devPreview}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={verifyOtp} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Enter 6-Digit OTP
            </label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="••••••"
              className="nc-input text-center font-mono text-lg tracking-widest"
            />
          </div>
          <button type="submit" disabled={loading || !code} className="nc-btn-primary nc-shimmer w-full py-3">
            Verify OTP & Continue
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export const VerificationStatusPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [verif, setVerif] = useState<any>(null);
  const [docType, setDocType] = useState("AADHAAR_REF");
  const [lastFour, setLastFour] = useState("");
  const [liveness, setLiveness] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const loadStatus = async () => {
    try {
      const res = await apiRequest<{ verification: any }>("/auth/kyc/status");
      setVerif(res.verification);
    } catch {}
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const submitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ verification: any }>("/auth/kyc/submit", {
        method: "POST",
        body: JSON.stringify({
          document_type: docType,
          id_last_four: lastFour,
          liveness_confirmed: liveness,
        }),
      });
      setVerif(res.verification);
      await refreshUser();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const statusBadge =
    verif?.status === "approved"
      ? { variant: "verified" as const, icon: CheckCircle2, label: "Approved" }
      : verif?.status === "rejected"
      ? { variant: "danger" as const, icon: AlertTriangle, label: "Rejected" }
      : verif?.status === "manual_review"
      ? { variant: "pending" as const, icon: Clock, label: "Requires Manual Review" }
      : { variant: "neutral" as const, icon: Clock, label: verif?.status || "Pending / Not Started" };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="nc-card-elevated p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="violet" icon="shield">
            Step 3 of 4 · KYC & Liveness
          </Badge>
          <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold text-white">Identity Verification Status</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Only masked verification references and statuses are retained—raw government ID
          documents are never stored or shared with members or venues.
        </p>

        {verif && verif.status !== "not_started" && (
          <div className="mt-5 space-y-1.5 rounded-xl border border-white/10 bg-[#080C1A] p-4 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Verification Status</span>
              <span className="font-bold uppercase text-white">{verif.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Liveness Check</span>
              <span className="text-slate-200">{verif.liveness_passed ? "Passed" : "Pending"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">18+ Proposed Age Policy</span>
              <span className="text-slate-200">
                {verif.age_verified_18_plus ? "Verified" : "Not Met"}
              </span>
            </div>
            {verif.rejection_reason && (
              <div className="pt-1 text-amber-300">{verif.rejection_reason}</div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={submitKyc} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Government ID Reference Type
              </label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="nc-input"
              >
                <option value="AADHAAR_REF">Aadhaar Reference (Masked)</option>
                <option value="PAN_REF">PAN Reference (Masked)</option>
                <option value="DL_REF">Driving Licence Reference</option>
                <option value="PASSPORT_REF">Passport Reference</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Last 4 Characters Only
              </label>
              <input
                maxLength={4}
                minLength={4}
                required
                placeholder="e.g. 4821"
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value)}
                className="nc-input font-mono"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#080C1A] p-3.5 text-xs text-slate-200 transition hover:border-violet-400/40">
            <input
              type="checkbox"
              checked={liveness}
              onChange={(e) => setLiveness(e.target.checked)}
              className="rounded border-slate-600 text-violet-500"
            />
            Confirm live selfie / liveness identity match check
          </label>

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={loading} className="nc-btn-primary nc-shimmer flex-1">
              <ShieldCheck className="h-4 w-4" />
              {loading ? "Verifying Identity..." : "Submit Identity Verification"}
            </button>
            {user?.payment_status !== "paid" ? (
              <Link to="/payment" className="nc-btn-secondary">
                Continue to ₹99 Payment →
              </Link>
            ) : (
              <button type="button" onClick={() => navigate("/home")} className="nc-btn-secondary">
                Go to Home Dashboard →
              </button>
            )}
          </div>
        </form>
      </motion.div>
    </div>
  );
};

export const PaymentPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [config, setConfig] = useState<any>(null);
  const [order, setOrder] = useState<any>(null);
  const [payMethod, setPayMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest("/auth/config").then(setConfig).catch(() => {});
  }, []);

  const handleCheckout = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ payment: any; razorpay_key_id?: string | null }>("/auth/payment/order", {
        method: "POST",
      });
      const currentOrder = res.payment;
      setOrder(currentOrder);

      let verifyPayload: any = { provider_order_id: currentOrder.provider_order_id };
      if (res.razorpay_key_id && !currentOrder.provider_order_id.startsWith("sbx_")) {
        const rzpRes = await openRazorpayCheckout({
          keyId: res.razorpay_key_id,
          orderId: currentOrder.provider_order_id,
          amountInr: currentOrder.amount_inr || 99,
          userName: user?.full_name,
          userEmail: user?.email,
          userPhone: user?.phone,
        });
        verifyPayload = {
          provider_order_id: currentOrder.provider_order_id,
          razorpay_payment_id: rzpRes.razorpay_payment_id,
          razorpay_signature: rzpRes.razorpay_signature,
        };
      }

      const verifyRes = await apiRequest<{ payment: any }>("/auth/payment/verify", {
        method: "POST",
        body: JSON.stringify(verifyPayload),
      });
      setOrder(verifyRes.payment);
      await refreshUser();
      if (verifyRes.payment.status === "paid") {
        setTimeout(() => navigate("/home"), 900);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fee = config?.registration_fee_inr ?? 99;

  return (
    <div className="mx-auto max-w-xl py-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="nc-card-elevated p-7"
      >
        <div className="flex items-center justify-between">
          <Badge variant="violet">Step 4 of 4 · Registration Checkout</Badge>
          <CreditCard className="h-5 w-5 text-violet-400" />
        </div>

        <h1 className="mt-4 text-2xl font-extrabold text-white">
          Monthly Membership Fee: ₹{fee}/mo
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          {config?.tax_note ||
            "₹99/month inclusive of applicable taxes. Unlock verified member groups and ₹29.70 milestone cashback eligibility."}
        </p>

        <div className="mt-5 space-y-2 rounded-xl border border-white/10 bg-[#080C1A] p-4 text-xs">
          <div className="flex justify-between text-slate-300">
            <span>Monthly Membership Activation</span>
            <span className="font-bold tabular-nums text-white">₹{Number(fee).toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>10-Member Milestone Cashback (30%)</span>
            <span className="font-semibold text-emerald-300">
              ₹29.70 (One-Time Promotional Credit)
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {user?.payment_status === "paid" ? (
          <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center">
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-400" />
            <div className="mt-2 text-sm font-bold text-white">
              Registration Payment Complete!
            </div>
            <Link to="/home" className="nc-btn-primary mt-4">
              Enter NIGHT GO Discover →
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                ["upi", "UPI / QR"],
                ["card", "Debit / Credit Card"],
                ["netbanking", "NetBanking"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPayMethod(id as any)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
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
              onClick={handleCheckout}
              disabled={loading}
              className="nc-btn-primary nc-shimmer w-full py-3"
            >
              <Lock className="h-4 w-4" />
              {loading ? "Processing Payment..." : `Complete ₹${Number(fee).toFixed(2)} Registration`}
            </button>

            <div className="text-center text-[11px] text-slate-500">
              Processed through configured payment provider adapter ({config?.providers?.payment || "configured"}).{" "}
              <Link to="/terms" className="text-[#C084FC] underline">
                Refund &amp; Cancellation Terms
              </Link>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
