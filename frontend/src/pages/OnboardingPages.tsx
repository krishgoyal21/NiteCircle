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
  RefreshCw,
  Upload,
  ArrowRight,
  Mail,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { openRazorpayCheckout } from "../utils/razorpay";
import { Badge } from "../components/Badge";
import { KycVerificationForm } from "../components/KycVerificationForm";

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
      navigate(user?.verification_status === "approved" ? "/home" : "/verification-status");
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
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [verif, setVerif] = useState<any>(null);
  const [showReupload, setShowReupload] = useState(false);
  const [checking, setChecking] = useState(false);

  const loadStatus = async () => {
    setChecking(true);
    try {
      const res = await apiRequest<{ verification: any }>("/auth/kyc/status");
      setVerif(res.verification);
      await refreshUser();
      if (res.verification?.status === "approved") {
        navigate("/home");
      }
    } catch {
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const isUnderProcess = verif?.status === "manual_review" || verif?.status === "pending";
  const isApproved = verif?.status === "approved" || user?.verification_status === "approved";

  const statusBadge = isApproved
    ? { variant: "verified" as const, label: "Approved" }
    : verif?.status === "rejected"
    ? { variant: "danger" as const, label: "Rejected" }
    : isUnderProcess
    ? { variant: "pending" as const, label: "Under Review · 3–4 Hours" }
    : { variant: "neutral" as const, label: verif?.status || "Documents Required" };

  const pipelineSteps = [
    {
      title: "18+ Eligibility & Government ID",
      detail: verif?.has_document
        ? `${verif.document_filename || "Document stored securely"}`
        : "Select Aadhaar, PAN, Driving Licence, or Passport",
      done: Boolean(verif?.has_document && verif?.age_verified_18_plus),
    },
    {
      title: "Live Face Verification",
      detail:
        verif?.has_face_photo && verif?.liveness_passed
          ? "Biometric liveness verified & stored in DB"
          : "Live camera verification required",
      done: Boolean(verif?.has_face_photo && verif?.liveness_passed),
    },
    {
      title: "NIGHT GO Team Review (3–4 Hours)",
      detail: isApproved
        ? "Approved by NIGHT GO moderation team"
        : isUnderProcess
        ? `Sent to ${verif?.team_email_recipient || "nightgo.info@gmail.com"} for manual verification`
        : "Queued automatically after document & face upload",
      done: isApproved,
      active: isUnderProcess && !isApproved,
    },
    {
      title: "Full Member Access Unlocked",
      detail: isApproved
        ? "Discover groups, places & member chats ready"
        : "Activates automatically upon team approval",
      done: isApproved,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl py-4 sm:py-6">
      {/* Studio Header Strip */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.06] pb-5"
      >
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="violet" icon="shield">
              Identity, Age &amp; Face Verification
            </Badge>
            <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {isUnderProcess
              ? "Verification Under Process"
              : isApproved
              ? "Identity & Age Approved"
              : "Complete Identity Verification"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">
            {isUnderProcess
              ? "Your documents and live face photo have been sent to our verification team. Review takes 3–4 hours — once approved, full NIGHT GO access unlocks automatically."
              : isApproved
              ? "Your KYC document and face verification have been approved by the NIGHT GO team."
              : "Upload Aadhaar, PAN, Driving Licence, or Passport and complete live face verification. Files are encrypted in our DB and reviewed by our team within 3–4 hours."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isUnderProcess && (
            <>
              <button
                type="button"
                disabled={checking}
                onClick={loadStatus}
                className="nc-btn-primary text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
                {checking ? "Checking..." : "Refresh Status"}
              </button>
              <button
                type="button"
                onClick={() => setShowReupload((v) => !v)}
                className="nc-btn-secondary text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                {showReupload ? "Close Upload" : "Re-upload Docs"}
              </button>
            </>
          )}
          {isApproved && (
            user?.payment_status !== "paid" ? (
              <Link to="/payment" className="nc-btn-primary text-xs">
                Continue to ₹99/mo Pass <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button type="button" onClick={() => navigate("/home")} className="nc-btn-primary text-xs">
                Open Home Dashboard <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )
          )}
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Live Review Pipeline & Upload Form */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-6 lg:col-span-7"
        >
          <div className="nc-card-elevated overflow-hidden p-6">
            {isUnderProcess && (
              <div className="relative mb-6 overflow-hidden rounded-full bg-white/[0.06] h-1">
                <div className="nc-scan-beam h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-[#A855F7] to-transparent" />
              </div>
            )}

            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                Verification Pipeline
              </h2>
              {isUnderProcess && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />
                  Est. 3–4 Hours
                </span>
              )}
            </div>

            <div className="space-y-4">
              {pipelineSteps.map((step, idx) => (
                <div key={step.title} className="relative flex gap-3.5">
                  {idx < pipelineSteps.length - 1 && (
                    <div
                      className={`absolute left-[11px] top-6 h-[calc(100%-6px)] w-px ${
                        step.done ? "bg-emerald-500/40" : "bg-white/[0.08]"
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                      step.done
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : step.active
                        ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                        : "border-white/10 bg-[#0b0a10] text-slate-500"
                    }`}
                  >
                    {step.done ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : step.active ? (
                      <Clock className="h-3.5 w-3.5 animate-pulse" />
                    ) : (
                      idx + 1
                    )}
                  </div>
                  <div className="pb-1">
                    <div className="text-sm font-semibold text-white">{step.title}</div>
                    <div className="mt-0.5 text-xs text-slate-400">{step.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(!isUnderProcess || showReupload) && !isApproved && (
            <div className="nc-card-elevated p-6">
              <KycVerificationForm
                onSuccess={(res) => {
                  setShowReupload(false);
                  if (res?.verification) setVerif(res.verification);
                  else loadStatus();
                }}
              />
            </div>
          )}
        </motion.div>

        {/* Right: Structured Verification Dossier & Session Persistence */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-5 lg:col-span-5"
        >
          <div className="nc-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                Verification Dossier
              </h2>
              <Lock className="h-3.5 w-3.5 text-slate-500" />
            </div>

            {verif && verif.status !== "not_started" ? (
              <dl className="divide-y divide-white/[0.06] text-xs">
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-slate-400">Current State</dt>
                  <dd className="font-semibold text-white">
                    {isUnderProcess ? "Under Process (3–4h)" : verif.status}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-slate-400">18+ Age Policy</dt>
                  <dd className="font-medium text-slate-200 tabular-nums">
                    {verif.age_verified_18_plus ? "18+ Verified" : "Not Met"}
                    {verif.submitted_dob ? ` · ${verif.submitted_dob}` : ""}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-slate-400">ID Document</dt>
                  <dd className="max-w-[190px] truncate font-medium text-slate-200">
                    {verif.has_document ? verif.document_filename || "Stored in DB" : "Pending"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-slate-400">Live Face Check</dt>
                  <dd className="font-medium text-slate-200">
                    {verif.has_face_photo && verif.liveness_passed ? "Captured & Verified" : "Pending"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-slate-400">Team Review</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                    <Mail className="h-3 w-3 text-[#C084FC]" />
                    {verif.team_email_recipient || "nightgo.info@gmail.com"}
                  </dd>
                </div>
                {verif.rejection_reason && (
                  <div className="py-3 text-amber-300">Note: {verif.rejection_reason}</div>
                )}
              </dl>
            ) : (
              <p className="text-xs leading-relaxed text-slate-400">
                No documents submitted yet. Complete the upload form to start your 3–4 hour verification review.
              </p>
            )}
          </div>

          <div className="nc-card space-y-3 p-5 text-xs">
            <div className="font-semibold text-slate-200">Session Persistence Active</div>
            <p className="leading-relaxed text-slate-400">
              Your login session stays saved even if you close this tab. Once our team approves your profile,
              reopening NIGHT GO takes you straight in.
            </p>
            {!isApproved && (
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
                className="nc-btn-secondary w-full text-xs"
              >
                Sign Out
              </button>
            )}
          </div>
        </motion.div>
      </div>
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
