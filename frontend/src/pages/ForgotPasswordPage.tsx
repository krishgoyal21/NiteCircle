import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, Mail, KeyRound, ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { apiRequest } from "../api/client";
import { Badge } from "../components/Badge";
import {
  PasswordStrengthChecklist,
  validatePasswordStrength,
} from "../components/PasswordStrengthChecklist";

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const sendResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<any>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setDeliveryInfo(res);
      if (res.is_sandbox && res.sandbox_otp_preview) {
        setCode(res.sandbox_otp_preview);
      }
      setStep(2);
    } catch (err: any) {
      setError(err.message || "Could not send password reset OTP.");
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const pwdErr = validatePasswordStrength(newPassword);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, new_password: newPassword }),
      });
      navigate("/login?reset=1");
    } catch (err: any) {
      setError(err.message || "Password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050711] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="nc-card-elevated w-full max-w-md p-7"
      >
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 transition hover:text-violet-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>

        <div className="mt-4 flex items-center justify-between">
          <Badge variant="violet" icon="shield">
            {step === 1 ? "Step 1 of 2 · Email Lookup" : "Step 2 of 2 · Reset Password"}
          </Badge>
          <Sparkles className="h-5 w-5 text-violet-400" />
        </div>

        <h1 className="mt-4 text-2xl font-extrabold text-white">
          {step === 1 ? "Forgot Your Password?" : "Verify Email OTP & Reset"}
        </h1>
        <p className="mt-1.5 text-xs text-slate-400">
          {step === 1
            ? "Enter your registered email address and we will send a 6-digit OTP to your inbox."
            : `Enter the 6-digit OTP sent to ${email} and choose a new password.`}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={sendResetOtp} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="nc-input pl-10"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="nc-btn-primary w-full py-3"
            >
              {loading ? "Sending Email OTP..." : "Send Password Reset OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={resetPassword} className="mt-5 space-y-4">
            {deliveryInfo && (
              <div className="rounded-xl border border-blue-500/35 bg-blue-500/10 p-3 text-xs text-blue-200">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  <div>
                    <div>{deliveryInfo.message}</div>
                    {deliveryInfo.is_sandbox && deliveryInfo.sandbox_otp_preview && (
                      <div className="mt-1 font-mono font-bold text-emerald-300">
                        Dev Code: {deliveryInfo.sandbox_otp_preview}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                6-Digit Email OTP
              </label>
              <input
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="nc-input text-center font-mono text-lg tracking-widest"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter strong password"
                  className="nc-input pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <PasswordStrengthChecklist password={newPassword} />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Confirm New Password
              </label>
              <input
                type={showPass ? "text" : "password"}
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="nc-input"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={sendResetOtp}
                disabled={loading}
                className="nc-btn-secondary py-3 text-xs"
              >
                Resend OTP
              </button>
              <button
                type="submit"
                disabled={loading}
                className="nc-btn-primary flex-1 py-3"
              >
                <KeyRound className="h-4 w-4" />
                {loading ? "Updating..." : "Reset Password"}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
};
