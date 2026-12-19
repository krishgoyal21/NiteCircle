import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Lock,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  Mail,
  ExternalLink,
  CheckCircle2,
  Send,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { AmbientBackdrop, BrandCrest } from "../components/MotionPrimitives";

const COMPANY_ADMIN_EMAIL = "nightgo.info@gmail.com";

function buildGmailComposeUrl(enteredId: string, requesterEmail?: string) {
  const subject = "NIGHT GO Admin Panel – Request for Admin ID & Password";
  const body = [
    "Hello NIGHT GO Team,",
    "",
    "Kindly provide me ID and password for admin login.",
    "",
    `Entered Admin ID (if any): ${enteredId.trim() || "Not provided"}`,
    `Staff / Reply-To Email: ${requesterEmail?.trim() || "Please reply to this email"}`,
  ].join("\n");

  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    COMPANY_ADMIN_EMAIL
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function buildMailtoUrl(enteredId: string, requesterEmail?: string) {
  const subject = "NIGHT GO Admin Panel – Request for Admin ID & Password";
  const body = [
    "Hello NIGHT GO Team,",
    "",
    "Kindly provide me ID and password for admin login.",
    "",
    `Entered Admin ID (if any): ${enteredId.trim() || "Not provided"}`,
    `Staff / Reply-To Email: ${requesterEmail?.trim() || "Please reply to this email"}`,
  ].join("\n");

  return `mailto:${COMPANY_ADMIN_EMAIL}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export const AdminLoginPage: React.FC = () => {
  const { user, loading: authLoading, loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user?.role === "admin") {
      navigate("/admin", { replace: true });
    }
  }, [user, authLoading, navigate]);

  const [showForgotBox, setShowForgotBox] = useState(false);
  const [requesterEmail, setRequesterEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotStatus, setForgotStatus] = useState<{
    message: string;
    emailSent: boolean;
  } | null>(null);

  const gmailUrl = useMemo(
    () => buildGmailComposeUrl(adminId, requesterEmail),
    [adminId, requesterEmail]
  );
  const mailtoUrl = useMemo(
    () => buildMailtoUrl(adminId, requesterEmail),
    [adminId, requesterEmail]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: any }>("/admin/login", {
        method: "POST",
        body: JSON.stringify({ admin_id: adminId.trim(), password }),
      });
      await loginWithToken(res.token, res.user);
      navigate("/admin");
    } catch (err: any) {
      setError(err.message || "Invalid administrator credentials");
    } finally {
      setLoading(false);
    }
  };

  const notifyCompanyServer = async (openGmail: boolean) => {
    if (openGmail) {
      window.open(gmailUrl, "_blank", "noopener,noreferrer");
    }
    setShowForgotBox(true);
    setForgotLoading(true);
    setError("");
    try {
      const res = await apiRequest<{
        message: string;
        email_sent: boolean;
      }>("/admin/forgot-password", {
        method: "POST",
        body: JSON.stringify({
          admin_id: adminId.trim(),
          requester_email: requesterEmail.trim(),
          note: "Admin clicked Forgot Password on Admin Panel",
        }),
      });
      setForgotStatus({
        message: res.message,
        emailSent: Boolean(res.email_sent),
      });
    } catch (err: any) {
      setForgotStatus({
        message:
          err.message ||
          `Gmail draft opened for ${COMPANY_ADMIN_EMAIL}. Please send the draft directly.`,
        emailSent: false,
      });
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#09090D] px-4 py-12">
      <AmbientBackdrop />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="mb-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#191620] px-2.5 py-1.5 text-xs font-semibold text-[#A6A3AF] transition hover:border-[#A855F7]/50 hover:text-white"
              aria-label="Go Back"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <Link to="/" className="flex items-center gap-2.5 text-sm font-bold text-white">
              <BrandCrest size={34} />
              <div>
                <div className="text-base font-extrabold tracking-tight text-white">NIGHT GO</div>
                <div className="text-[10px] font-medium uppercase tracking-widest text-[#C084FC]">
                  Dedicated Admin Panel
                </div>
              </div>
            </Link>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs text-[#A6A3AF] hover:text-white"
          >
            Member Sign In
          </Link>
        </div>

        <div className="nc-card-elevated p-6 sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/30 bg-[#A855F7]/10 px-3 py-1 text-[11px] font-semibold text-[#C084FC]">
            <ShieldCheck className="h-3.5 w-3.5" /> Separate Super Admin Login Panel
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
            Admin Panel Sign In
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#A6A3AF]">
            This portal is strictly separated from member and venue partner accounts. Enter your
            authorized NIGHT GO Administrator ID and password to manage platform operations.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">Admin ID</label>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111017] px-3.5 py-2.5 transition duration-200 focus-within:border-[#A855F7]/70 focus-within:bg-[#09090D] focus-within:ring-2 focus-within:ring-[#A855F7]/20">
                <KeyRound className="h-4 w-4 shrink-0 text-[#A6A3AF]" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="Enter Admin ID"
                  className="min-w-0 flex-1 bg-transparent text-base text-white placeholder-[#A6A3AF]/60 outline-none sm:text-sm"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-200">Password</label>
                <button
                  type="button"
                  onClick={() => notifyCompanyServer(true)}
                  className="text-xs font-semibold text-[#C084FC] transition hover:text-white hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111017] px-3.5 py-2.5 transition duration-200 focus-within:border-[#A855F7]/70 focus-within:bg-[#09090D] focus-within:ring-2 focus-within:ring-[#A855F7]/20">
                <Lock className="h-4 w-4 shrink-0 text-[#A6A3AF]" />
                <input
                  type={showPass ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Admin Password"
                  className="min-w-0 flex-1 bg-transparent text-base text-white placeholder-[#A6A3AF]/60 outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="shrink-0 text-slate-400 transition hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="nc-btn-primary w-full py-3 text-sm"
            >
              {loading ? "Verifying Credentials..." : "Enter Admin Console"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {showForgotBox && (
            <div className="mt-5 space-y-3 rounded-2xl border border-[#A855F7]/30 bg-[#111017] p-4">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C084FC]" />
                <div>
                  <div className="text-xs font-bold text-white">
                    Request Admin ID &amp; Password from Company
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#A6A3AF]">
                    A Gmail draft addressed to{" "}
                    <span className="font-semibold text-white">{COMPANY_ADMIN_EMAIL}</span> stating{" "}
                    <em>&ldquo;Kindly provide me ID and password for admin login&rdquo;</em> has been
                    prepared.
                  </p>
                </div>
              </div>

              {forgotStatus && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-2.5 text-[11px] ${
                    forgotStatus.emailSent
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                      : "border-violet-500/30 bg-violet-500/10 text-violet-200"
                  }`}
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{forgotStatus.message}</span>
                </div>
              )}

              <div className="space-y-2">
                <input
                  type="email"
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  placeholder="Optional: your staff email for verification"
                  className="nc-input py-2 text-xs"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <a
                    href={gmailUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="nc-btn-primary py-2 text-xs"
                  >
                    Open Gmail Draft <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    disabled={forgotLoading}
                    onClick={() => notifyCompanyServer(false)}
                    className="nc-btn-secondary py-2 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {forgotLoading ? "Notifying..." : "Notify Company Again"}
                  </button>
                </div>
                <a
                  href={mailtoUrl}
                  className="block text-center text-[11px] text-[#A6A3AF] underline hover:text-white"
                >
                  Or open default email app ({COMPANY_ADMIN_EMAIL})
                </a>
              </div>
            </div>
          )}

          <div className="mt-5 border-t border-white/[0.08] pt-4 text-[11px] text-[#A6A3AF]">
            Need access?{" "}
            <a
              href={gmailUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => notifyCompanyServer(false)}
              className="font-semibold text-[#C084FC] hover:underline"
            >
              Email {COMPANY_ADMIN_EMAIL}
            </a>{" "}
            · All admin logins and recovery requests are logged.
          </div>
        </div>
      </motion.div>
    </div>
  );
};
