import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Compass,
  ShieldCheck,
  Users,
  Sparkles,
  Mail,
  CheckCircle2,
  Scale,
  Lock,
  ArrowRight,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { Badge } from "../components/Badge";

export const AboutPage: React.FC = () => (
  <div className="mx-auto max-w-4xl space-y-6">
    <div className="nc-card-elevated p-7">
      <Badge variant="violet">About NIGHT GO</Badge>
      <h1 className="mt-3 text-3xl font-extrabold text-white">
        Find Your People. Find Your Place. Go Out.
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-[#A6A3AF]">
        NIGHT GO is a social nightlife discovery and AI group-matching platform launching across
        Delhi NCR—covering Delhi, Dwarka, Connaught Place, Hauz Khas, Aerocity, Saket, Greater
        Kailash, Noida, Greater Noida, Gurugram, Cyber Hub, and Sector 29.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          {
            title: "Not a Dating App",
            body: "Built for students, working professionals, and newcomers seeking verified group company—not swipes or romantic matching.",
          },
          {
            title: "Verified First",
            body: "Every group participant passes 18+ age verification, OTP checks, and masked KYC references.",
          },
          {
            title: "Built For India",
            body: "Architected to scale seamlessly from Delhi NCR to Bengaluru, Mumbai, Pune, and Hyderabad.",
          },
        ].map((item) => (
          <div key={item.title} className="rounded-xl border border-white/10 bg-[#111017] p-4 text-xs">
            <div className="font-bold text-white">{item.title}</div>
            <p className="mt-1.5 text-[#A6A3AF]">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const HowItWorksPage: React.FC = () => (
  <div className="mx-auto max-w-4xl space-y-6">
    <div className="nc-card-elevated p-7">
      <Badge variant="pink">Step-by-Step Guide</Badge>
      <h1 className="mt-3 text-3xl font-extrabold text-white">How NIGHT GO Works</h1>
      <p className="mt-2 text-sm text-[#A6A3AF]">
        Explore plans, verified members, and Delhi NCR nightlife spots completely free. Pay ₹99
        only once when you join or host your first group.
      </p>
      <div className="mt-6 space-y-4">
        {[
          {
            icon: Users,
            title: "1. Register Free & Set Your Nightlife Preferences",
            desc: "Create your account, verify OTP, and select your music genres (Bollywood, EDM, Punjabi, Hip-hop, Techno, Live music), budget per night, and preferred NCR zones.",
          },
          {
            icon: Sparkles,
            title: "2. AI Group-to-Person & Person-to-Group Matching",
            desc: "Our configurable backend matching engine ranks compatibility across location (20%), availability (20%), budget (15%), music (15%), venue style (10%), social vibe (10%), and group size (10%).",
          },
          {
            icon: ShieldCheck,
            title: "3. Verify Identity & Activate ₹99/mo Pass on Group Join",
            desc: "Complete 18+ Gov ID verification + liveness check and the ₹99/month membership fee before requesting to join or creating a group.",
          },
          {
            icon: Compass,
            title: "4. Host Approval, Polls, Attendance & ₹29.70 Reward",
            desc: "Hosts approve compatible members. Unlock group chat, venue voting polls, attendance confirmation, partner QR offers, and earn ₹29.70 Shared Wallet credit once at 10 eligible members.",
          },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.title} className="flex gap-4 rounded-xl border border-white/10 bg-[#111017] p-5">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#C084FC]" />
              <div>
                <h2 className="text-base font-bold text-white">{s.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#A6A3AF]">{s.desc}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex gap-3">
        <Link to="/plans" className="nc-btn-primary text-xs">
          Explore Nightlife <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/create-plan" className="nc-btn-secondary text-xs">
          Create Your Group
        </Link>
      </div>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState({ name: "", email: "", topic: "general", message: "" });
  const [sentMsg, setSentMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSentMsg("");
    setLoading(true);
    try {
      const res = await apiRequest<{ message: string }>("/safety/contact", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setSentMsg(res.message);
      setForm({ name: "", email: "", topic: "general", message: "" });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="nc-card-elevated p-7">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#C084FC]">
          <Mail className="h-4 w-4 text-[#EC4899]" /> Delhi NCR Operations Desk
        </div>
        <h1 className="mt-2 text-2xl font-extrabold text-white">Contact NIGHT GO</h1>
        <p className="mt-1 text-xs text-[#A6A3AF]">
          Reach out for member support, venue partnerships, safety escalations, or pilot inquiries.
        </p>

        {sentMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3 text-xs text-white">
            <CheckCircle2 className="h-4 w-4 text-[#22C55E]" /> {sentMsg}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Your Name"
              className="nc-input"
            />
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="nc-input"
            />
          </div>
          <select
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            className="nc-input"
          >
            <option value="general">General Question</option>
            <option value="venue_partnership">Venue Partnership Pilot</option>
            <option value="payment_refund">₹99 Fee / Refund Policy</option>
            <option value="safety">Safety or Moderation Escalation</option>
          </select>
          <textarea
            required
            rows={4}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="How can our Delhi NCR team help?"
            className="nc-input"
          />
          <button type="submit" disabled={loading} className="nc-btn-primary">
            {loading ? "Sending..." : "Send Message"}
          </button>
        </form>
      </div>
    </div>
  );
};

export const TermsPage: React.FC = () => (
  <div className="mx-auto max-w-4xl space-y-4">
    <div className="nc-card-elevated space-y-4 p-7 text-xs leading-relaxed text-[#A6A3AF]">
      <div className="flex items-center gap-2 text-white">
        <Scale className="h-5 w-5 text-[#C084FC]" />
        <h1 className="text-2xl font-extrabold">Terms &amp; Conditions</h1>
      </div>
      <p>
        <strong className="text-white">1. Social Discovery Positioning:</strong> NIGHT GO is a
        verified social nightlife discovery and group-matching platform—NOT a dating application.
      </p>
      <p>
        <strong className="text-white">2. Eligibility (18+ Proposed Policy):</strong> Platform
        access is restricted to adults aged 18+. Individual nightlife venues enforce Delhi NCR /
        Haryana / UP statutory drinking age policies independently at the door.
      </p>
      <p>
        <strong className="text-white">3. ₹99 Monthly Membership Fee &amp; Refunds:</strong>{" "}
        Browsing is free. A ₹99/month membership fee (inclusive of applicable taxes, subject
        to CA confirmation) is required before joining or hosting verified groups. Refunds
        and cancellations can be requested via Support Tickets in compliance with gateway timelines.
      </p>
      <p>
        <strong className="text-white">4. Shared Group Wallet Credits:</strong> Promotional ₹29.70
        credits unlocked once per verified account upon a qualifying 10-member milestone are
        non-withdrawable promotional credits redeemable strictly for permitted in-app or partner
        bill discounts.
      </p>
      <p>
        <strong className="text-white">5. Safety Disclaimer:</strong> Identity verification helps
        improve trust but does not guarantee another member&apos;s behaviour or personal safety.
      </p>
      <p>
        <strong className="text-white">6. Account Deletion Policy (Groups &amp; Non-Refundable Funds):</strong>{" "}
        Account deletion requests are processed via the NIGHT GO Admin Panel. Once executed, all
        groups and plans created by the user are permanently deleted, and all account funds,
        membership fees, and promotional wallet credits are forfeited and non-refundable.
      </p>
    </div>
  </div>
);

export const PrivacyPage: React.FC = () => (
  <div className="mx-auto max-w-4xl space-y-4">
    <div className="nc-card-elevated space-y-4 p-7 text-xs leading-relaxed text-[#A6A3AF]">
      <div className="flex items-center gap-2 text-white">
        <Lock className="h-5 w-5 text-[#22C55E]" />
        <h1 className="text-2xl font-extrabold">Privacy Policy (DPDP Act Aligned)</h1>
      </div>
      <p>
        NIGHT GO processes personal data in alignment with India&apos;s Digital Personal Data
        Protection (DPDP) Act principles: explicit consent, data minimization, and purpose
        limitation.
      </p>
      <p>
        <strong className="text-white">Identity Verification Masking:</strong> We never expose
        government ID numbers, raw document images, personal mobile numbers, or home addresses to
        other users or venue partners. Only verification provider reference IDs and masked badges
        are stored.
      </p>
      <p>
        <strong className="text-white">Privacy Controls &amp; Deletion:</strong> Members can toggle
        visibility of age, neighborhood area, interests, and joined groups inside{" "}
        <Link to="/profile" className="text-[#C084FC] underline">Profile Settings</Link>, and submit
        an account deletion request anytime.
      </p>
    </div>
  </div>
);
