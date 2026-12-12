import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, Lock, KeyRound, ArrowRight, ArrowLeft } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { AmbientBackdrop, BrandCrest } from "../components/MotionPrimitives";

export const AdminLoginPage: React.FC = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();

  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#09090D] px-4 py-12">
      <AmbientBackdrop />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-sm font-bold text-white">
            <BrandCrest size={34} />
            <div>
              <div className="text-base font-extrabold tracking-tight text-white">NIGHT GO</div>
              <div className="text-[10px] font-medium uppercase tracking-widest text-[#C084FC]">
                Operations &amp; Admin Panel
              </div>
            </div>
          </Link>
          <Link to="/login" className="inline-flex items-center gap-1 text-xs text-[#A6A3AF] hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Member Login
          </Link>
        </div>

        <div className="nc-card-elevated p-6 sm:p-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/30 bg-[#A855F7]/10 px-3 py-1 text-[11px] font-semibold text-[#C084FC]">
            <ShieldCheck className="h-3.5 w-3.5" /> Restricted Super Admin Access
          </div>

          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
            Admin Panel Sign In
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#A6A3AF]">
            Authenticate with your authorized NIGHT GO administrator ID to manage users, KYC
            reviews, groups, Delhi NCR venues, offers, payments, and audit logs.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">Admin ID</label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A6A3AF]" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="Enter Admin ID"
                  className="nc-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-200">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A6A3AF]" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Admin Password"
                  className="nc-input pl-10"
                />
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

          <div className="mt-5 border-t border-white/[0.08] pt-4 text-[11px] text-[#A6A3AF]">
            All administrative logins and actions are recorded in the immutable NIGHT GO audit log.
          </div>
        </div>
      </motion.div>
    </div>
  );
};
