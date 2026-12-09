import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles, LogIn, ShieldCheck, Building2, UserCheck, Users } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export const LoginPage: React.FC = () => {
  const { loginWithToken, quickDemoLogin } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: any }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      await loginWithToken(res.token, res.user);
      if (res.user.role === "admin") navigate("/admin");
      else if (res.user.role === "venue_partner") navigate("/partner");
      else navigate("/home");
    } catch (err: any) {
      setError(err.message || "Sign in failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSwitch = async (email: string, dest: string) => {
    setError("");
    setLoading(true);
    try {
      await quickDemoLogin(email);
      navigate(dest);
    } catch (err: any) {
      setError(err.message || "Demo sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060813] px-4 py-12">
      <div className="grid w-full max-w-4xl gap-6 lg:grid-cols-5">
        <div className="nc-card-elevated p-7 lg:col-span-3">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold text-violet-300">
            <Sparkles className="h-4 w-4" /> NiteCircle · Delhi NCR Pilot
          </Link>
          <h1 className="mt-4 text-2xl font-extrabold text-white">Sign In to Your Account</h1>
          <p className="mt-1 text-sm text-slate-400">
            Access verified social plans, group chats, wallet rewards, or partner/admin portals.
          </p>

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
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="nc-input"
              />
            </div>
            <button type="submit" disabled={loading} className="nc-btn-primary w-full py-3">
              <LogIn className="h-4 w-4" />
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
            <span>New to NiteCircle?</span>
            <Link to="/register" className="font-semibold text-violet-300 hover:underline">
              Create Verified Account →
            </Link>
          </div>
        </div>

        {/* Sponsor Quick Role Switcher */}
        <div className="nc-card p-6 lg:col-span-2">
          <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
            Sample Role Switcher (Demo Data)
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Jump straight into any role using pre-seeded Delhi NCR sample accounts:
          </p>

          <div className="mt-4 space-y-2.5">
            <button
              onClick={() => handleDemoSwitch("aarav.sharma@demo.nitecircle.in", "/home")}
              disabled={loading}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-left transition hover:border-violet-500/50"
            >
              <UserCheck className="h-5 w-5 text-emerald-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-white">Verified Member (Aarav)</div>
                <div className="text-[11px] text-slate-400">₹29.70 credited wallet & active groups</div>
              </div>
            </button>

            <button
              onClick={() => handleDemoSwitch("meera.kapoor@demo.nitecircle.in", "/home")}
              disabled={loading}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-left transition hover:border-violet-500/50"
            >
              <Users className="h-5 w-5 text-violet-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-white">Host / Creator (Meera)</div>
                <div className="text-[11px] text-slate-400">Manage plans & pending join requests</div>
              </div>
            </button>

            <button
              onClick={() => handleDemoSwitch("partner.hauzkhas@demo.nitecircle.in", "/partner")}
              disabled={loading}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-left transition hover:border-cyan-500/50"
            >
              <Building2 className="h-5 w-5 text-cyan-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-white">Venue Partner (Velvet Rooftop)</div>
                <div className="text-[11px] text-slate-400">Offers, QR validation & 12% commissions</div>
              </div>
            </button>

            <button
              onClick={() => handleDemoSwitch("admin@demo.nitecircle.in", "/admin")}
              disabled={loading}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-left transition hover:border-blue-500/50"
            >
              <ShieldCheck className="h-5 w-5 text-blue-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-white">Platform Admin (Operations)</div>
                <div className="text-[11px] text-slate-400">KYC queue, ledger, BI & moderation</div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
