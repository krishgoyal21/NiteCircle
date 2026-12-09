import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Users,
  MapPin,
  Sparkles,
  Award,
  ArrowRight,
  Lock,
  MessageSquare,
  Building2,
  Presentation,
  Zap,
  QrCode,
} from "lucide-react";
import { Badge } from "../components/Badge";
import {
  AmbientBackdrop,
  SpotlightCard,
  MilestoneRing,
  LivePulse,
} from "../components/MotionPrimitives";

const DELHI_HOTSPOTS = [
  {
    area: "Hauz Khas Village",
    vibe: "Rooftops & Vinyl Sets",
    img: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=800&q=80",
  },
  {
    area: "DLF CyberHub",
    vibe: "Tapas, Jazz & Mixers",
    img: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80",
  },
  {
    area: "Connaught Place",
    vibe: "Speakeasies & Drives",
    img: "https://images.unsplash.com/photo-1572116469696-31de0f17cc34?auto=format&fit=crop&w=800&q=80",
  },
  {
    area: "Khan Market",
    vibe: "Intimate Terrace Tables",
    img: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80",
  },
];

export const LandingPage: React.FC = () => {
  return (
    <div className="relative min-h-screen bg-[#050711] text-slate-100 overflow-hidden">
      <AmbientBackdrop />

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050711]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <motion.div
              whileHover={{ rotate: 12, scale: 1.06 }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-blue-600 shadow-glow"
            >
              <Sparkles className="h-5 w-5 text-white" />
            </motion.div>
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-white">NiteCircle</span>
              <span className="sm:ml-2 w-fit rounded-full border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-violet-200">
                Delhi NCR Pilot
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/sponsor-demo" className="hidden sm:inline-flex nc-btn-secondary py-2 text-xs">
              <Presentation className="h-3.5 w-3.5 text-amber-300" />
              Sponsor Demo
            </Link>
            <Link to="/login" className="px-2 py-1.5 text-xs sm:text-sm font-semibold text-slate-300 transition hover:text-white">
              Sign In
            </Link>
            <Link to="/register" className="nc-btn-primary nc-shimmer min-h-[36px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm">
              Join (₹99)
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Split Section */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2.5 rounded-full border border-violet-400/35 bg-violet-500/10 px-4 py-1.5 text-xs font-semibold text-violet-200 backdrop-blur-md"
            >
              <LivePulse color="emerald" />
              Verified Social Discovery & Nightlife · Delhi NCR
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08 }}
              className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:mt-6 sm:text-5xl lg:text-6xl lg:leading-[1.08]"
            >
              Find People. Build Groups.{" "}
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-cyan-400 bg-clip-text text-transparent">
                Make Plans. Discover Places.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16 }}
              className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg"
            >
              Meet verified members across Hauz Khas, CyberHub, Connaught Place, and Khan Market.
              Form curated 2–9 person plans or unlock{" "}
              <span className="font-bold text-emerald-300">₹29.70 promotional cashback</span> when
              your group reaches 10 verified members.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.24 }}
              className="mt-8 flex flex-col gap-3.5 sm:flex-row"
            >
              <Link to="/register" className="nc-btn-primary nc-shimmer px-7 py-3.5 text-sm sm:text-base">
                Get Verified & Join (₹99 One-Time)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/sponsor-demo" className="nc-btn-secondary px-7 py-3.5 text-sm sm:text-base">
                <Presentation className="h-4 w-4 text-amber-300" />
                Launch Sponsor Demo
              </Link>
            </motion.div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> KYC & OTP Gated Groups
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-violet-400" /> Real-Time Socket.IO Chat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-cyan-400" /> Venue Visits Never Mandatory
              </span>
            </div>
          </div>

          {/* Right Floating Interactive Preview Stack */}
          <div className="relative lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="relative space-y-4"
            >
              {/* Floating Sample Plan Card */}
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
                className="nc-card-elevated p-5"
              >
                <div className="flex items-center justify-between">
                  <Badge variant="violet" icon="sparkles">
                    Sample Preview · Friday 9:00 PM
                  </Badge>
                  <LivePulse label="9/10 Joined" color="emerald" />
                </div>
                <div className="mt-3 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Hauz Khas Rooftop Vinyl Mixer
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      1 spot away from ₹29.70 milestone cashback
                    </p>
                  </div>
                  <MilestoneRing current={9} target={10} size={64} />
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs">
                  <span className="text-slate-300">Auto Group Chat Unlocked</span>
                  <span className="font-bold text-emerald-300">+₹29.70 at 10</span>
                </div>
              </motion.div>

              {/* Floating Sample Chat & Partner Strip */}
              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
                className="grid gap-3 sm:grid-cols-2"
              >
                <div className="nc-card p-4 border-cyan-500/30">
                  <div className="text-[11px] font-bold text-cyan-300">VERIFIED PARTNER</div>
                  <div className="mt-1 text-sm font-bold text-white">The Velvet Rooftop</div>
                  <div className="mt-1 text-[11px] text-slate-400">18% Group Offer · QR Pass</div>
                </div>
                <div className="nc-holo-card rounded-2xl p-4">
                  <div className="text-[11px] font-bold text-violet-200">PROMO WALLET</div>
                  <div className="mt-1 text-xl font-extrabold text-white">₹29.70</div>
                  <div className="text-[11px] text-emerald-300">One-time milestone credit</div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Two Primary Journeys */}
        <div className="mt-20 grid gap-6 md:grid-cols-2">
          <SpotlightCard className="p-7 border-violet-500/30" glowColor="rgba(139, 92, 246, 0.22)">
            <div className="flex items-center justify-between">
              <Badge variant="violet" icon="sparkles">
                Primary Journey 01
              </Badge>
              <Users className="h-6 w-6 text-violet-400" />
            </div>
            <h2 className="mt-4 text-2xl font-bold text-white">Find Your People</h2>
            <p className="mt-2 text-sm text-slate-300">
              Browse or create social plans—clubbing, dinners, concerts, night drives, or casual
              meetups. Groups of 2–9 operate normally; reach 10 eligible members once to trigger
              ₹29.70 promotional wallet cashback. Venue visits are never mandatory.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/plans" className="nc-btn-primary py-2 text-xs">
                Browse Plans
              </Link>
              <Link to="/login" className="nc-btn-secondary py-2 text-xs">
                Member Sign In
              </Link>
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-7 border-cyan-500/30" glowColor="rgba(6, 182, 212, 0.2)">
            <div className="flex items-center justify-between">
              <Badge variant="partner" icon="partner">
                Primary Journey 02
              </Badge>
              <MapPin className="h-6 w-6 text-cyan-400" />
            </div>
            <h2 className="mt-4 text-2xl font-bold text-white">Explore Places</h2>
            <p className="mt-2 text-sm text-slate-300">
              Discover Delhi NCR nightlife venues, rooftop lounges, and dining spots completely
              independent of group formation. Clearly separated Verified Partner Offers and General
              Venue Information with verified hours and QR attribution.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/venues" className="nc-btn-secondary py-2 text-xs border-cyan-400/40">
                Explore Venues Now
              </Link>
              <Link to="/login" className="nc-btn-secondary py-2 text-xs">
                Partner Portal
              </Link>
            </div>
          </SpotlightCard>
        </div>

        {/* Delhi NCR Hotspots Visual Strip */}
        <div className="mt-16">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-violet-300">
                Delhi NCR Pilot Zones
              </div>
              <h2 className="mt-1 text-2xl font-extrabold text-white">
                Curated Nightlife Micro-Markets
              </h2>
            </div>
            <Link to="/venues" className="text-xs font-semibold text-cyan-300 hover:underline">
              Explore all venues →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {DELHI_HOTSPOTS.map((spot, idx) => (
              <motion.div
                key={spot.area}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.08 }}
                whileHover={{ y: -5 }}
                className="group relative h-52 overflow-hidden rounded-2xl border border-white/10"
              >
                <img
                  src={spot.img}
                  alt={spot.area}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050711] via-[#050711]/40 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <div className="text-sm font-extrabold text-white">{spot.area}</div>
                  <div className="text-xs text-violet-300">{spot.vibe}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Core Pillars */}
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ShieldCheck,
              title: "Trust-First Verification",
              desc: "OTP, 18+ proposed age gate, sandbox KYC reference & ₹99 payment gating before member-only groups.",
            },
            {
              icon: MessageSquare,
              title: "Isolated Group Chat",
              desc: "Real-time Socket.IO group chat automatically unlocked only for accepted group members.",
            },
            {
              icon: Award,
              title: "₹29.70 Milestone Credit",
              desc: "Idempotent 10-member snapshot & database-enforced one-time promotional wallet reward.",
            },
            {
              icon: Building2,
              title: "Partner Attribution",
              desc: "Separate customer offers & 12–15% proposed commission tracked via QR & eligible bills.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <SpotlightCard key={item.title} className="p-5">
                <Icon className="h-5 w-5 text-violet-400" />
                <h3 className="mt-3 text-sm font-bold text-white">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </SpotlightCard>
            );
          })}
        </div>

        <div className="mt-12 text-center">
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs text-slate-400 backdrop-blur-md">
            <Lock className="h-3.5 w-3.5 text-violet-400" />
            Identity verification helps improve trust but does not guarantee another member&apos;s
            behaviour or personal safety.
          </div>
        </div>
      </section>
    </div>
  );
};
