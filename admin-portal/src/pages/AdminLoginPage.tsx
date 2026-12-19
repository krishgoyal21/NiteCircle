import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Mail,
  ExternalLink,
  Send,
  CheckCircle2,
  Server,
} from "lucide-react";
import { adminRequest, getApiBase, setCustomApiBase } from "../api/client";
import { useAdminAuth } from "../context/AdminAuthContext";
import { NightGoWordmark } from "../components/BrandMark";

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

export const AdminLoginPage: React.FC = () => {
  const { admin, loading: authLoading, loginAdmin } = useAdminAuth();
  const navigate = useNavigate();

  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showServerConfig, setShowServerConfig] = useState(false);
  const [apiServerUrl, setApiServerUrl] = useState(getApiBase());

  const [showForgotBox, setShowForgotBox] = useState(false);
  const [requesterEmail, setRequesterEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotStatus, setForgotStatus] = useState<{ message: string; emailSent: boolean } | null>(
    null
  );

  useEffect(() => {
    if (!authLoading && admin?.role === "admin") {
      navigate("/", { replace: true });
    }
  }, [admin, authLoading, navigate]);

  const gmailUrl = useMemo(
    () => buildGmailComposeUrl(adminId, requesterEmail),
    [adminId, requesterEmail]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await adminRequest<{ token: string; user: any }>("/admin/login", {
        method: "POST",
        body: JSON.stringify({ admin_id: adminId.trim(), password }),
      });
      await loginAdmin(res.token, res.user);
      navigate("/", { replace: true });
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
      const res = await adminRequest<{ message: string; email_sent: boolean }>(
        "/admin/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({
            admin_id: adminId.trim(),
            requester_email: requesterEmail.trim(),
            note: "Admin clicked Forgot Password on separate NIGHT GO Admin Website",
          }),
        }
      );
      setForgotStatus({ message: res.message, emailSent: Boolean(res.email_sent) });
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07070b] px-4 py-12">
      <div className="nc-grid-bg pointer-events-none absolute inset-0 opacity-65" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[480px]"
        style={{
          background:
            "radial-gradient(ellipse 65% 55% at 50% 0%, rgba(139, 92, 246, 0.16) 0%, rgba(109, 40, 217, 0.04) 55%, transparent 100%)",
        }}
      />
      <div className="nc-panel-enter relative z-10 w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <NightGoWordmark height={38} />
            <span className="rounded-md border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C084FC]">
              Admin
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowServerConfig((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
          >
            <Server className="h-3.5 w-3.5 text-[#C084FC]" /> API URL
          </button>
        </div>

        {showServerConfig && (
          <div className="nc-card space-y-2 p-4 text-xs">
            <label className="block font-semibold text-white">
              Main NIGHT GO Backend API URL (for separate domain deployment)
            </label>
            <div className="flex gap-2">
              <input
                value={apiServerUrl}
                onChange={(e) => setApiServerUrl(e.target.value)}
                placeholder="https://your-main-site.vercel.app/api"
                className="nc-input py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  setCustomApiBase(apiServerUrl === "/api" ? "" : apiServerUrl);
                  setShowServerConfig(false);
                }}
                className="nc-btn-primary shrink-0"
              >
                Save
              </button>
            </div>
          </div>
        )}

        <div className="nc-card-elevated p-6 sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/30 bg-[#A855F7]/10 px-3 py-1 text-[11px] font-semibold text-[#C084FC]">
            <ShieldCheck className="h-3.5 w-3.5" /> Separate Super Admin Portal
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
            Admin Console Sign In
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#A6A3AF]">
            This standalone website governs NIGHT GO KYC verification approvals, account deletion
            requests, group moderation, venues, partner commissions, rewards, and BI analytics.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">Admin ID</label>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111017] px-3.5 py-2.5 focus-within:border-[#A855F7]/70 focus-within:bg-[#09090D]">
                <KeyRound className="h-4 w-4 shrink-0 text-[#A6A3AF]" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="Enter Admin ID"
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#A6A3AF]/60 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-200">Password</label>
                <button
                  type="button"
                  onClick={() => notifyCompanyServer(true)}
                  className="text-xs font-semibold text-[#C084FC] hover:text-white hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#111017] px-3.5 py-2.5 focus-within:border-[#A855F7]/70 focus-within:bg-[#09090D]">
                <Lock className="h-4 w-4 shrink-0 text-[#A6A3AF]" />
                <input
                  type={showPass ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Admin Password"
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-[#A6A3AF]/60 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="shrink-0 text-slate-400 hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="nc-btn-primary w-full py-3 text-sm">
              {loading ? "Authenticating..." : "Enter Admin Console"}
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
                  <p className="mt-1 text-[11px] text-[#A6A3AF]">
                    Gmail draft to <strong className="text-white">{COMPANY_ADMIN_EMAIL}</strong>{" "}
                    stating &ldquo;Kindly provide me ID and password for admin login&rdquo; is ready.
                  </p>
                </div>
              </div>
              {forgotStatus && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-2.5 text-[11px] text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{forgotStatus.message}</span>
                </div>
              )}
              <input
                type="email"
                value={requesterEmail}
                onChange={(e) => setRequesterEmail(e.target.value)}
                placeholder="Optional: staff email for reply"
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
                  {forgotLoading ? "Sending..." : "Notify Company"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
