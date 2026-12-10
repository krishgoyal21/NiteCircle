import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Building2, CheckCircle2, QrCode, TrendingUp, ShieldCheck, ArrowRight } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { SpotlightCard } from "../components/MotionPrimitives";

export const BecomePartnerPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    area: "Hauz Khas Village, New Delhi",
    address: "",
    description: "",
    contact_phone: "",
    price_band: "₹2,200 for two (approx.)",
    group_suitability: "Groups of 4–12",
    proposed_offer: "15% group discount or complimentary platter for verified groups of 6+",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/partner/apply", {
        method: "POST",
        body: JSON.stringify(form),
      });
      await refreshUser();
      navigate("/partner");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="nc-card-elevated p-6 sm:p-8">
        <Badge variant="partner" icon="partner">
          Delhi NCR Hospitality Network
        </Badge>
        <h1 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">
          Partner Your Venue With NiteCircle
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Bring high-intent, identity-verified social groups to your tables with ₹0 pilot
          onboarding fees, transparent QR bill attribution, and separate customer offer &
          commission configuration.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: CheckCircle2,
              title: "₹0 Pilot Onboarding",
              desc: "Start with 3 verified 10+ member groups before long-term commitments.",
            },
            {
              icon: QrCode,
              title: "QR & Code Attribution",
              desc: "Verify eligible group bills directly from your Partner Portal.",
            },
            {
              icon: TrendingUp,
              title: "12–15% Proposed Commission",
              desc: "Pay commission solely on verified, completed, attributable bills.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <SpotlightCard key={item.title} className="p-4" glowColor="rgba(6, 182, 212, 0.18)">
                <Icon className="h-5 w-5 text-cyan-400" />
                <div className="mt-2 text-sm font-bold text-white">{item.title}</div>
                <div className="mt-1 text-xs text-slate-400">{item.desc}</div>
              </SpotlightCard>
            );
          })}
        </div>
      </div>

      {!user ? (
        <div className="nc-card p-8 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-cyan-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Sign In or Register First</h2>
          <p className="mt-1 text-xs text-slate-400">
            Create an account or sign in to submit your Delhi NCR venue partner application.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link to="/login" className="nc-btn-secondary text-xs">
              Sign In
            </Link>
            <Link to="/register" className="nc-btn-primary text-xs">
              Create Account <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <motion.form
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleSubmit}
          className="nc-card-elevated space-y-4 p-6 sm:p-8"
        >
          <div className="flex items-center gap-2 text-lg font-bold text-white">
            <Building2 className="h-5 w-5 text-cyan-400" />
            Venue Partner Application
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Venue Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Echoes Terrace & Lounge"
                className="nc-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Delhi NCR Area
              </label>
              <input
                required
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="nc-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Full Street Address
              </label>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Building, Floor, Market, City"
                className="nc-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Contact Phone
              </label>
              <input
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                placeholder="+91-11-..."
                className="nc-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Proposed Customer Group Offer
              </label>
              <input
                value={form.proposed_offer}
                onChange={(e) => setForm({ ...form, proposed_offer: e.target.value })}
                className="nc-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Venue Description & Vibe
              </label>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe music, seating, ambience, and group suitability..."
                className="nc-input"
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="nc-btn-primary nc-shimmer w-full py-3">
            {loading ? "Submitting Application..." : "Submit Partner Application & Open Portal"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </motion.form>
      )}
    </div>
  );
};
