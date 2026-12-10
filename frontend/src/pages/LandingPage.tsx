import React, { useEffect, useState } from "react";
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
  Zap,
  QrCode,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { Plan, Venue } from "../types";
import { Badge } from "../components/Badge";
import {
  AmbientBackdrop,
  SpotlightCard,
  MilestoneRing,
  LivePulse,
  StaggerGrid,
  StaggerItem,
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
  const [featuredPlan, setFeaturedPlan] = useState<Plan | null>(null);
  const [featuredVenue, setFeaturedVenue] = useState<Venue | null>(null);

  useEffect(() => {
    apiRequest<{ plans: Plan[] }>("/plans")
      .then((res) => {
        const p = res.plans?.find((x) => !x.milestone_achieved) || res.plans?.[0];
        if (p) setFeaturedPlan(p);
      })
      .catch(() => {});
    apiRequest<{ venues: Venue[] }>("/venues?partner_only=true")
      .then((res) => {
        if (res.venues?.[0]) setFeaturedVenue(res.venues[0]);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#050711] text-slate-100">
      <AmbientBackdrop />

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050711]/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <motion.div
              whileHover={{ rotate: 12, scale: 1.06 }}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-blue-600 shadow-glow sm:h-10 sm:w-10"
            >
              <Sparkles className="h-5 w-5 text-white" />
            </motion.div>
            <div className="flex flex-col sm:flex-row sm:items-center">
              <span className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                NiteCircle
              </span>
              <span className="w-fit rounded-full border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-violet-200 sm:ml-2 sm:text-[10px]">
                Delhi NCR
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/become-partner"
              className="hidden sm:inline-flex nc-btn-secondary py-2 text-xs"
            >
              <Building2 className="h-3.5 w-3.5 text-cyan-300" />
              Partner Your Venue
            </Link>
            <Link
              to="/login"
              className="px-2 py-1.5 text-xs font-semibold text-slate-300 transition hover:text-white sm:text-sm"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="nc-btn-primary nc-shimmer min-h-[36px] px-3 py-1.5 text-xs sm:min-h-[42px] sm:px-4 sm:py-2 sm:text-sm"
            >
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
              <Link
                to="/register"
                className="nc-btn-primary nc-shimmer px-7 py-3.5 text-sm sm:text-base"
              >
                Get Verified & Join (₹99 One-Time)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/plans" className="nc-btn-secondary px-7 py-3.5 text-sm sm:text-base">
                Explore Live Plans & Places
              </Link>
            </motion.div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> KYC & OTP Gated Groups
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-violet-400" /> Real-Time Group Chat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-cyan-400" /> Venue Visits Never Mandatory
              </span>
            </div>
          </div>

          {/* Right Live Interactive Preview Stack */}
          <div className="relative lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="relative space-y-4"
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
                whileHover={{ scale: 1.02 }}
                className="nc-card-elevated p-5"
              >
                <Link to={featuredPlan ? `/plans/${featuredPlan.id}` : "/plans"} className="block">
                  <div className="flex items-center justify-between">
                    <Badge variant="violet" icon="sparkles">
                      {featuredPlan?.activity_type || "Night-out"} ·{" "}
                      {featuredPlan?.event_date || "Upcoming"}
                    </Badge>
                    <LivePulse
                      label={`${featuredPlan?.current_member_count ?? 8}/10 Joined`}
                      color="emerald"
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {featuredPlan?.title || "Khan Market Speakeasy Listening Session"}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {featuredPlan?.meeting_area || "Khan Market, New Delhi"}
                      </p>
                    </div>
                    <MilestoneRing
                      current={Math.min(10, featuredPlan?.current_member_count ?? 8)}
                      target={10}
                      size={64}
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs">
                    <span className="text-slate-300">Auto Group Chat Unlocked</span>
                    <span className="font-bold text-emerald-300">+₹29.70 at 10</span>
                  </div>
                </Link>
              </motion.div>

              <motion.div
                animate={{ y: [0, 6, 0] }}
                transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
                className="grid gap-3 sm:grid-cols-2"
              >
                <Link
                  to={featuredVenue ? `/venues/${featuredVenue.id}` : "/venues"}
                  className="nc-card border-cyan-500/30 p-4 transition hover:-translate-y-1 hover:border-cyan-400"
                >
                  <div className="text-[11px] font-bold text-cyan-300">VERIFIED PARTNER</div>
                  <div className="mt-1 truncate text-sm font-bold text-white">
                    {featuredVenue?.name || "The Velvet Rooftop"}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-400">
                    {featuredVenue?.active_offers?.[0]?.title || "Partner Group Offer · QR Pass"}
                  </div>
                </Link>
                <Link
                  to="/wallet"
                  className="nc-holo-card rounded-2xl p-4"
                >
                  <div className="text-[11px] font-bold text-violet-200">PROMO WALLET</div>
                  <div className="mt-1 text-xl font-extrabold text-white">₹29.70</div>
                  <div className="text-[11px] text-emerald-300">One-time milestone credit</div>
                </Link>
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Two Primary Journeys */}
        <div className="mt-20 grid items-stretch gap-6 md:grid-cols-2">
          <SpotlightCard
            className="border-violet-500/30 p-7"
            glowColor="rgba(139, 92, 246, 0.24)"
          >
            <div>
              <div className="flex items-center justify-between">
                <Badge variant="violet" icon="sparkles">
                  Primary Journey 01
                </Badge>
                <Users className="h-6 w-6 text-violet-400 transition-transform duration-300 group-hover:scale-110" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-white">Find Your People</h2>
              <p className="mt-2 text-sm text-slate-300">
                Browse or create social plans—clubbing, dinners, concerts, night drives, or casual
                meetups. Groups of 2–9 operate normally; reach 10 eligible members once to trigger
                ₹29.70 promotional wallet cashback. Venue visits are never mandatory.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/plans" className="nc-btn-primary py-2 text-xs">
                Browse Plans
              </Link>
              <Link to="/login" className="nc-btn-secondary py-2 text-xs">
                Member Sign In
              </Link>
            </div>
          </SpotlightCard>

          <SpotlightCard
            className="border-cyan-500/30 p-7"
            glowColor="rgba(6, 182, 212, 0.22)"
          >
            <div>
              <div className="flex items-center justify-between">
                <Badge variant="partner" icon="partner">
                  Primary Journey 02
                </Badge>
                <MapPin className="h-6 w-6 text-cyan-400 transition-transform duration-300 group-hover:scale-110" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-white">Explore Places</h2>
              <p className="mt-2 text-sm text-slate-300">
                Discover Delhi NCR nightlife venues, rooftop lounges, and dining spots completely
                independent of group formation. Clearly separated Verified Partner Offers and
                General Venue Information with verified hours and QR attribution.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/venues" className="nc-btn-secondary border-cyan-400/40 py-2 text-xs">
                Explore Venues Now
              </Link>
              <Link to="/become-partner" className="nc-btn-secondary py-2 text-xs">
                Partner Your Venue
              </Link>
            </div>
          </SpotlightCard>
        </div>

        {/* Delhi NCR Hotspots Visual Strip */}
        <div className="mt-16">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-violet-300">
                Delhi NCR Hotspots
              </div>
              <h2 className="mt-1 text-2xl font-extrabold text-white">
                Curated Nightlife Micro-Markets
              </h2>
            </div>
            <Link to="/venues" className="text-xs font-semibold text-cyan-300 hover:underline">
              Explore all venues →
            </Link>
          </div>
          <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {DELHI_HOTSPOTS.map((spot) => (
              <StaggerItem key={spot.area}>
                <Link
                  to={`/venues?area=${encodeURIComponent(spot.area.split(" ")[0])}`}
                  className="group relative block h-52 overflow-hidden rounded-2xl border border-white/10 transition duration-300 hover:-translate-y-1.5 hover:border-violet-400/50 hover:shadow-glow"
                >
                  <img
                    src={spot.img}
                    alt={spot.area}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050711] via-[#050711]/40 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 transition-transform duration-300 group-hover:translate-x-1">
                    <div className="text-sm font-extrabold text-white">{spot.area}</div>
                    <div className="text-xs text-violet-300">{spot.vibe}</div>
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>

        {/* Core Pillars */}
        <StaggerGrid className="mt-16 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ShieldCheck,
              title: "Trust-First Verification",
              desc: "OTP, 18+ age verification, KYC reference & ₹99 activation protect member-only groups.",
            },
            {
              icon: MessageSquare,
              title: "Isolated Group Chat",
              desc: "Real-time group chat automatically unlocked only for accepted group members.",
            },
            {
              icon: Award,
              title: "₹29.70 Milestone Credit",
              desc: "Idempotent 10-member snapshot & database-enforced one-time promotional wallet reward.",
            },
            {
              icon: Building2,
              title: "Partner Attribution",
              desc: "Separate customer offers & partner commissions tracked via QR & eligible bills.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.title}>
                <SpotlightCard className="h-full p-5">
                  <Icon className="h-5 w-5 text-violet-400 transition-transform duration-300 group-hover:scale-110" />
                  <h3 className="mt-3 text-sm font-bold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.desc}</p>
                </SpotlightCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>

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
