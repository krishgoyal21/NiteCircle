import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ShieldCheck, Smartphone, CreditCard, CheckCircle2, AlertTriangle, Clock } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";

export const OtpVerifyPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [channel, setChannel] = useState<"sms" | "email">("sms");
  const [code, setCode] = useState("");
  const [sandboxHint, setSandboxHint] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const identifier = channel === "sms" ? user?.phone || "" : user?.email || "";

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
      if (res.sandbox_otp_preview) {
        setSandboxHint(res.sandbox_otp_preview);
        setCode(res.sandbox_otp_preview);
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
      navigate("/verification-status");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl py-6">
      <div className="nc-card-elevated p-7">
        <div className="flex items-center justify-between">
          <Badge variant="violet" icon="shield">
            Step 2 of 4 · Sandbox OTP
          </Badge>
          <Smartphone className="h-5 w-5 text-violet-400" />
        </div>
        <h1 className="mt-4 text-2xl font-extrabold text-white">Mobile & Email OTP Verification</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Using configurable OTP provider abstraction (currently running in labeled Sandbox Mode).
        </p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setChannel("sms")}
            className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
              channel === "sms"
                ? "border-violet-500 bg-violet-500/20 text-white"
                : "border-slate-700 bg-[#080C1A] text-slate-400"
            }`}
          >
            Mobile ({user?.phone || "Not set"})
          </button>
          <button
            type="button"
            onClick={() => setChannel("email")}
            className={`flex-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
              channel === "email"
                ? "border-violet-500 bg-violet-500/20 text-white"
                : "border-slate-700 bg-[#080C1A] text-slate-400"
            }`}
          >
            Email ({user?.email || "Not set"})
          </button>
        </div>

        <button
          type="button"
          onClick={sendOtp}
          disabled={loading || !identifier}
          className="nc-btn-secondary mt-4 w-full"
        >
          Send Sandbox OTP Code
        </button>

        {statusMsg && (
          <div className="mt-4 rounded-xl border border-blue-500/35 bg-blue-500/10 p-3 text-xs text-blue-200">
            <div>{statusMsg}</div>
            {sandboxHint && (
              <div className="mt-1 font-mono font-bold text-emerald-300">
                Sandbox Preview Code: {sandboxHint}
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
            <label className="mb-1 block text-xs font-semibold text-slate-300">Enter 6-Digit OTP</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              className="nc-input text-center font-mono text-lg tracking-widest"
            />
          </div>
          <button type="submit" disabled={loading || !code} className="nc-btn-primary w-full py-3">
            Verify OTP & Continue
          </button>
        </form>
      </div>
    </div>
  );
};

export const VerificationStatusPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [verif, setVerif] = useState<any>(null);
  const [docType, setDocType] = useState("AADHAAR_REF");
  const [lastFour, setLastFour] = useState("4821");
  const [liveness, setLiveness] = useState(true);
  const [simOutcome, setSimOutcome] = useState("approved");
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
          simulate_outcome: simOutcome,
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
    <div className="mx-auto max-w-2xl py-6 space-y-6">
      <div className="nc-card-elevated p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="violet" icon="shield">
            Step 3 of 4 · KYC & Liveness
          </Badge>
          <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold text-white">Identity Verification Status</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Powered by an abstract third-party KYC interface (currently Sandbox KYC Provider). Only
          provider references and verification statuses are stored—never raw identity documents.
        </p>

        {verif && verif.status !== "not_started" && (
          <div className="mt-5 rounded-xl border border-slate-800 bg-[#080C1A] p-4 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Verification Status</span>
              <span className="font-bold text-white uppercase">{verif.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Liveness Check</span>
              <span className="text-slate-200">{verif.liveness_passed ? "Passed" : "Not Passed"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">18+ Proposed Age Policy</span>
              <span className="text-slate-200">{verif.age_verified_18_plus ? "Verified" : "Failed"}</span>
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
                value={lastFour}
                onChange={(e) => setLastFour(e.target.value)}
                className="nc-input font-mono"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={liveness}
                onChange={(e) => setLiveness(e.target.checked)}
                className="rounded border-slate-600 text-violet-500"
              />
              Live Selfie / Liveness Match Confirmed
            </label>
            <div>
              <select
                value={simOutcome}
                onChange={(e) => setSimOutcome(e.target.value)}
                className="nc-input text-xs"
              >
                <option value="approved">Sandbox Outcome: Approved</option>
                <option value="manual_review">Sandbox Outcome: Manual Review</option>
                <option value="pending">Sandbox Outcome: Pending</option>
                <option value="rejected">Sandbox Outcome: Rejected</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={loading} className="nc-btn-primary flex-1">
              <ShieldCheck className="h-4 w-4" />
              {loading ? "Submitting to Sandbox KYC..." : "Submit Verification"}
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
      </div>
    </div>
  );
};

export const PaymentPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [config, setConfig] = useState<any>(null);
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest("/auth/config").then(setConfig).catch(() => {});
  }, []);

  const createOrder = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ payment: any }>("/auth/payment/order", {
        method: "POST",
      });
      setOrder(res.payment);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const completePayment = async (outcome: "paid" | "failed") => {
    if (!order) return;
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ payment: any }>("/auth/payment/verify", {
        method: "POST",
        body: JSON.stringify({
          provider_order_id: order.provider_order_id,
          simulate_outcome: outcome,
        }),
      });
      setOrder(res.payment);
      await refreshUser();
      if (res.payment.status === "paid") {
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
      <div className="nc-card-elevated p-7">
        <div className="flex items-center justify-between">
          <Badge variant="violet">Step 4 of 4 · Sandbox Payment</Badge>
          <CreditCard className="h-5 w-5 text-violet-400" />
        </div>

        <h1 className="mt-4 text-2xl font-extrabold text-white">
          One-Time Registration Fee: ₹{fee}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          {config?.tax_note ||
            "₹99 inclusive of applicable taxes. Tax presentation requires CA & payment gateway confirmation."}
        </p>

        <div className="mt-5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
          <strong>SANDBOX PAYMENT GATEWAY:</strong> Simulated payment flow for pilot & sponsor
          demonstration. No real funds are debited.
        </div>

        <div className="mt-5 rounded-xl border border-slate-800 bg-[#080C1A] p-4 text-xs space-y-2">
          <div className="flex justify-between text-slate-300">
            <span>Configurable Registration Fee</span>
            <span className="font-bold text-white">₹{Number(fee).toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Eligible 10-Member Milestone Cashback (30%)</span>
            <span className="font-semibold text-emerald-300">₹29.70 (One-Time Promotional Credit)</span>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {user?.payment_status === "paid" ? (
          <div className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
            <div className="mt-2 text-sm font-bold text-white">Registration Payment Complete!</div>
            <Link to="/home" className="nc-btn-primary mt-4">
              Enter NiteCircle Dashboard →
            </Link>
          </div>
        ) : !order ? (
          <button
            onClick={createOrder}
            disabled={loading}
            className="nc-btn-primary mt-6 w-full py-3"
          >
            {loading ? "Initializing Sandbox Order..." : `Initialize ₹${fee} Sandbox Order`}
          </button>
        ) : (
          <div className="mt-6 space-y-3">
            <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs text-slate-300">
              Order ID: <span className="font-mono text-violet-300">{order.provider_order_id}</span> ·
              Status: <span className="font-bold uppercase">{order.status}</span>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => completePayment("paid")}
                disabled={loading}
                className="nc-btn-primary flex-1 py-3"
              >
                Simulate Successful Payment
              </button>
              <button
                onClick={() => completePayment("failed")}
                disabled={loading}
                className="nc-btn-secondary py-3 text-rose-300"
              >
                Simulate Failure
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
