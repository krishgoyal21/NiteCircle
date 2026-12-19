import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles,
  LogIn,
  ShieldCheck,
  Building2,
  Award,
  MessageSquare,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { SpotlightCard } from "../components/MotionPrimitives";

export const LoginPage: React.FC = () => {
  const { user, loading: authLoading, loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const wasReset = searchParams.get("reset") === "1";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;
    if (user.role === "admin") navigate("/admin", { replace: true });
    else if (user.role === "venue_partner") navigate("/partner", { replace: true });
    else if (!user.otp_verified) navigate("/otp-verify", { replace: true });
    else if (user.verification_status !== "approved") navigate("/verification-status", { replace: true });
    else navigate("/home", { replace: true });
  }, [user, authLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: any }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      if (res.user.role === "admin") {
        setError("Administrator accounts must sign in at the separate Admin Panel (/admin-login).");
        return;
      }
      await loginWithToken(res.token, res.user);
      if (res.user.role === "venue_partner") navigate("/partner");
      else if (!res.user.otp_verified) navigate("/otp-verify");
      else if (res.user.verification_status !== "approved") navigate("/verification-status");
      else navigate("/home");
    } catch (err: any) {
      setError(err.message || "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090D] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="grid w-full max-w-4xl items-stretch gap-6 lg:grid-cols-5"
      >
        <div className="nc-card-elevated flex flex-col justify-between p-7 lg:col-span-3">
          <div>
            <div className="flex items-center justify-between gap-3">
              <Link
                to="/"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#C084FC] transition hover:text-white"
              >
                <Sparkles className="h-4 w-4 text-[#EC4899]" /> NIGHT GO · Delhi NCR
              </Link>
              <button
                type="button"
                onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111017] px-3 py-1.5 text-xs font-semibold text-[#A6A3AF] transition hover:border-[#A855F7]/50 hover:text-white"
                aria-label="Go Back"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-white">Sign In to Your Account</h1>
            <p className="mt-1 text-sm text-slate-400">
              Access verified social plans, group chats, wallet rewards, and venue partner portals.
            </p>

            {wasReset && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                Password updated successfully! Sign in with your new password.
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Email or Mobile Number
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com or +9198..."
                  className="nc-input"
                />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-300">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-violet-300 transition hover:text-violet-200 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="nc-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading} className="nc-btn-primary nc-shimmer w-full py-3">
                <LogIn className="h-4 w-4" />
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-slate-400">
            <span>
              New to NIGHT GO?{" "}
              <Link to="/register" className="font-semibold text-[#C084FC] hover:underline">
                Create Free Account →
              </Link>
            </span>
            <Link to="/admin-login" className="text-[11px] text-slate-500 hover:text-slate-300">
              Admin Panel →
            </Link>
          </div>
        </div>

        {/* Verified Ecosystem Highlights */}
        <SpotlightCard className="p-6 lg:col-span-2" glowColor="rgba(6, 182, 212, 0.18)">
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-violet-300">
              Verified Social Ecosystem
            </div>
            <div className="space-y-3">
              {[
                {
                  icon: ShieldCheck,
                  title: "Verified Community",
                  desc: "Email OTP, KYC reference & ₹99 registration protect every member-only group.",
                  color: "text-emerald-400",
                },
                {
                  icon: Award,
                  title: "₹29.70 Milestone Credit",
                  desc: "Earned once when your qualifying group hits 10 verified members.",
                  color: "text-violet-400",
                },
                {
                  icon: MessageSquare,
                  title: "Private Group Chat",
                  desc: "Unlocked automatically only for accepted members of your plan.",
                  color: "text-blue-400",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/30 p-3 transition hover:border-violet-400/40"
                  >
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${item.color}`} />
                    <div>
                      <div className="text-xs font-bold text-white">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{item.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 space-y-2.5 border-t border-white/10 pt-4">
            <Link
              to="/become-partner"
              className="group flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs transition hover:border-cyan-400"
            >
              <span className="flex items-center gap-2 font-semibold text-cyan-200">
                <Building2 className="h-4 w-4" /> Own a Delhi NCR Venue?
              </span>
              <ArrowRight className="h-4 w-4 text-cyan-300 transition group-hover:translate-x-1" />
            </Link>
            <Link
              to="/admin-login"
              className="group flex items-center justify-between rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-xs transition hover:border-violet-400"
            >
              <span className="flex items-center gap-2 font-semibold text-violet-200">
                <ShieldCheck className="h-4 w-4 text-[#C084FC]" /> Platform Admin? Open Admin Login
              </span>
              <ArrowRight className="h-4 w-4 text-violet-300 transition group-hover:translate-x-1" />
            </Link>
          </div>
        </SpotlightCard>
      </motion.div>
    </div>
  );
};
