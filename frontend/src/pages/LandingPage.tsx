import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Users,
  MapPin,
  Award,
  ArrowLeft,
  ArrowRight,
  Lock,
  MessageSquare,
  Building2,
  Zap,
  QrCode,
  Compass,
  CreditCard,
  Sparkles,
  ChevronDown,
  Tag,
  Sliders,
  LayoutDashboard,
  Clock,
} from "lucide-react";
import { apiRequest, getCachedData, prefetchApi } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Plan, Venue, Offer } from "../types";
import { Badge } from "../components/Badge";
import {
  AmbientBackdrop,
  SpotlightCard,
  MilestoneRing,
  StaggerGrid,
  StaggerItem,
  BrandCrest,
} from "../components/MotionPrimitives";

const DELHI_NCR_ZONES = [
  {
    area: "Hauz Khas Village",
    vibe: "Rooftops & Indie Vinyl",
    img: "https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80",
  },
  {
    area: "Cyber Hub, Gurugram",
    vibe: "Tapas, Lounges & Jazz",
    img: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
  },
  {
    area: "Connaught Place",
    vibe: "Speakeasies & Craft Pubs",
    img: "https://images.unsplash.com/photo-1572116469696-31de0f17cc34?auto=format&fit=crop&w=900&q=80",
  },
  {
    area: "Aerocity, New Delhi",
    vibe: "Nightclubs & Soundstages",
    img: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=80",
  },
];

const MORE_NCR_LOCATIONS = [
  "Delhi",
  "Dwarka",
  "Saket",
  "Greater Kailash",
  "Noida",
  "Greater Noida",
  "Sector 29 Gurugram",
  "Gurugram",
];

const MATCHING_FACTORS = [
  { label: "Location compatibility", weight: 20, desc: "Proximity across South Delhi, CP, Gurugram, Noida & Dwarka" },
  { label: "Date & availability", weight: 20, desc: "Tonight, Tomorrow, or Weekend timing sync" },
  { label: "Budget compatibility", weight: 15, desc: "Per-night spend range alignment (₹1,000–₹4,000+)" },
  { label: "Music preferences", weight: 15, desc: "Bollywood, EDM, Punjabi, Hip-hop, Techno, Live music" },
  { label: "Venue preferences", weight: 10, desc: "Clubs, Pubs, Lounges & Rooftop parties" },
  { label: "Social preferences", weight: 10, desc: "Chill mixers vs. high-energy dance floors" },
  { label: "Group size fit", weight: 10, desc: "Cozy 2–4, balanced 5–8, or 10+ milestone circles" },
];

const FAQS = [
  {
    q: "Is NIGHT GO a dating app?",
    a: "No. NIGHT GO is strictly a social nightlife discovery and group-matching platform designed for college students, working professionals, and newcomers in Delhi NCR who want safe, verified company to explore clubs, pubs, lounges, and live gigs.",
  },
  {
    q: "When do I have to pay the ₹99 monthly fee?",
    a: "Signing up, completing your nightlife preferences, and browsing groups, venues, and offers are completely free. You only pay the ₹99/month membership fee (inclusive of applicable taxes) when joining or hosting verified groups.",
  },
  {
    q: "How does the ₹29.70 Shared Group Wallet cashback work?",
    a: "Groups of 2–9 operate normally. When a qualifying group reaches 10 unique verified & paid members, each of those 10 members receives ₹29.70 promotional credit (30% of ₹99) once across their account lifecycle, tracked in an auditable wallet ledger.",
  },
  {
    q: "Are compatibility scores a trust or safety guarantee?",
    a: "Never. AI compatibility percentages reflect nightlife preference alignment (music, budget, area, availability). Identity verification improves community trust, but never guarantees another member's behaviour or personal safety.",
  },
  {
    q: "How do venue partnerships and offers work?",
    a: "Partner venues onboard with ₹0 initial pilot fee for 3 verified 10+ member groups, offer curated group perks (such as 15–20% eligible bill discounts or complimentary platters), and settle 12–15% commission on QR-verified completed bills.",
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [plans, setPlans] = useState<Plan[]>(() => getCachedData("/plans")?.plans || []);
  const [venues, setVenues] = useState<Venue[]>(() => getCachedData("/venues")?.venues || []);
  const [offers, setOffers] = useState<Offer[]>(() => getCachedData("/venues/offers")?.offers || []);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    apiRequest<{ plans: Plan[] }>("/plans")
      .then((res) => setPlans(res.plans || []))
      .catch(() => {});
    apiRequest<{ venues: Venue[] }>("/venues")
      .then((res) => setVenues(res.venues || []))
      .catch(() => {});
    apiRequest<{ offers: Offer[] }>("/venues/offers")
      .then((res) => setOffers(res.offers || []))
      .catch(() => {});
  }, []);

  const featuredPlan = plans.find((x) => !x.milestone_achieved) || plans[0] || null;
  const featuredVenue =
    venues.find((v) => v.partner_status === "verified_partner") || venues[0] || null;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#09090D] text-white">
      <AmbientBackdrop />

      {/* 1. Cinematic Nightlife Backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[660px] overflow-hidden opacity-25">
        <img
          src="https://images.unsplash.com/photo-1566417713940-fe7c737a9ef2?auto=format&fit=crop&w=1600&q=80"
          alt="Delhi NCR Nightlife"
          className="h-full w-full scale-105 object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#09090D]/70 via-[#09090D]/88 to-[#09090D]" />
      </div>

      {/* Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#09090D]/85 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#191620] text-[#A6A3AF] transition hover:border-[#A855F7]/50 hover:text-white active:scale-95"
              aria-label="Go Back"
              title="Go Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <Link to="/" className="flex items-center gap-2.5">
              <BrandCrest size={34} />
              <div className="flex items-baseline gap-2">
                <span className="text-base font-extrabold tracking-[-0.02em] text-white sm:text-lg">
                  NIGHT GO
                </span>
                <span className="hidden text-[11px] font-medium uppercase tracking-[0.14em] text-[#A6A3AF] sm:inline">
                  Delhi NCR
                </span>
              </div>
            </Link>
          </div>

          <nav className="hidden items-center gap-6 md:flex">
            <Link
              to="/plans"
              onMouseEnter={() => prefetchApi("/plans")}
              className="text-xs font-medium text-[#A6A3AF] transition hover:text-white"
            >
              Explore Groups
            </Link>
            <Link
              to="/venues"
              onMouseEnter={() => prefetchApi("/venues")}
              className="text-xs font-medium text-[#A6A3AF] transition hover:text-white"
            >
              Discover Places
            </Link>
            <Link
              to="/offers"
              onMouseEnter={() => prefetchApi("/venues/offers")}
              className="text-xs font-medium text-[#A6A3AF] transition hover:text-white"
            >
              Offers
            </Link>
            <Link
              to="/how-it-works"
              className="text-xs font-medium text-[#A6A3AF] transition hover:text-white"
            >
              How It Works
            </Link>
            <Link
              to="/become-partner"
              className="text-xs font-medium text-[#A6A3AF] transition hover:text-white"
            >
              Venue Partners
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              user.role === "admin" ? (
                <Link to="/admin" className="nc-btn-primary h-9 px-4 py-1.5 text-xs sm:text-sm">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Admin Console
                </Link>
              ) : user.role === "venue_partner" ? (
                <Link to="/partner" className="nc-btn-primary h-9 px-4 py-1.5 text-xs sm:text-sm">
                  <Building2 className="h-3.5 w-3.5" />
                  Partner Portal
                </Link>
              ) : user.verification_status === "approved" ? (
                <Link to="/home" className="nc-btn-primary h-9 px-4 py-1.5 text-xs sm:text-sm">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Open Dashboard
                </Link>
              ) : (
                <Link
                  to={user.otp_verified ? "/verification-status" : "/otp-verify"}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                >
                  <Clock className="h-3.5 w-3.5" />
                  {user.verification_status === "manual_review"
                    ? "Verification Under Process"
                    : "Complete Verification"}
                </Link>
              )
            ) : (
              <>
                <Link
                  to="/admin-login"
                  className="hidden items-center gap-1.5 rounded-lg border border-[#A855F7]/30 bg-[#A855F7]/10 px-2.5 py-1.5 text-xs font-semibold text-[#C084FC] transition hover:border-[#A855F7]/60 hover:text-white sm:inline-flex"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin Login
                </Link>
                <Link
                  to="/login"
                  className="px-2.5 py-1.5 text-xs font-medium text-[#A6A3AF] transition hover:text-white sm:text-sm"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="nc-btn-primary h-9 px-4 py-1.5 text-xs sm:text-sm"
                >
                  Join Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* SECTION 1: HERO */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="inline-flex items-center gap-2 rounded-full border border-[#A855F7]/30 bg-[#191620] px-3.5 py-1.5 text-xs font-medium text-[#C084FC]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              Find Your People. Find Your Place. Go Out. · Delhi NCR
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="mt-5 text-3xl font-extrabold tracking-[-0.03em] text-white sm:mt-6 sm:text-5xl lg:text-6xl lg:leading-[1.06]"
            >
              Don&apos;t Have Plans?{" "}
              <span className="bg-gradient-to-r from-[#A855F7] via-[#C084FC] to-[#EC4899] bg-clip-text text-transparent">
                Find Your People. Make Them.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="mt-6 max-w-xl text-base leading-relaxed text-[#A6A3AF] sm:text-lg"
            >
              New to Delhi? Looking for people to party with? Discover verified communities, explore
              the best nightlife spots and make every night count with NIGHT GO.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.15 }}
              className="mt-8 flex flex-col gap-3 sm:flex-row"
            >
              <Link
                to="/plans"
                onMouseEnter={() => prefetchApi("/plans")}
                className="nc-btn-primary px-6 py-3 text-sm"
              >
                <Compass className="h-4 w-4" />
                Explore Nightlife
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/create-plan"
                className="nc-btn-secondary px-6 py-3 text-sm"
              >
                <Users className="h-4 w-4 text-[#C084FC]" />
                Create Your Group
              </Link>
            </motion.div>

            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-[#A6A3AF]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#22C55E]" /> 18+ KYC &amp; Selfie Verified
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#A855F7]" /> AI Compatibility Matching
              </span>
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-[#EC4899]" /> Not a Dating App
              </span>
            </div>
          </div>

          {/* Live Group & Venue Spotlight Card */}
          <div className="relative lg:col-span-5">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="space-y-4"
            >
              <div className="nc-card-elevated p-5">
                {featuredPlan ? (
                  <Link
                    to={`/plans/${featuredPlan.id}`}
                    onMouseEnter={() => prefetchApi(`/plans/${featuredPlan.id}`)}
                    className="block"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="violet">
                        {featuredPlan.activity_type} · {featuredPlan.event_date}
                      </Badge>
                      <span className="text-[11px] font-semibold text-[#22C55E]">
                        {featuredPlan.current_member_count}/{featuredPlan.desired_capacity} joined
                      </span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-4">
                      <div>
                        <h3 className="text-base font-bold text-white">{featuredPlan.title}</h3>
                        <p className="mt-1 text-xs text-[#A6A3AF]">
                          {featuredPlan.meeting_area} · Est. ₹
                          {featuredPlan.budget_per_person_inr ?? 1500}/person
                        </p>
                      </div>
                      <MilestoneRing
                        current={Math.min(10, featuredPlan.current_member_count)}
                        target={10}
                        size={62}
                      />
                    </div>
                    <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#111017] px-3 py-2 text-xs">
                      <span className="text-[#A6A3AF]">Host-approved chat + polls</span>
                      <span className="font-semibold text-[#22C55E]">₹29.70 reward at 10</span>
                    </div>
                  </Link>
                ) : (
                  <Link to="/create-plan" className="block">
                    <div className="flex items-center justify-between">
                      <Badge variant="violet">Delhi NCR · Live Platform</Badge>
                      <span className="text-[11px] font-semibold text-[#22C55E]">Up to 10+ seats</span>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-4">
                      <div>
                        <h3 className="text-base font-bold text-white">
                          Host the First Group Tonight
                        </h3>
                        <p className="mt-1 text-xs text-[#A6A3AF]">
                          Connaught Place, Hauz Khas, Aerocity, Cyber Hub &amp; Noida
                        </p>
                      </div>
                      <MilestoneRing current={0} target={10} size={62} />
                    </div>
                    <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#111017] px-3 py-2 text-xs">
                      <span className="text-[#A6A3AF]">Verified host approval &amp; chat</span>
                      <span className="font-semibold text-[#22C55E]">₹29.70 credit at 10</span>
                    </div>
                  </Link>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Link
                  to={featuredVenue ? `/venues/${featuredVenue.id}` : "/become-partner"}
                  onMouseEnter={() => featuredVenue && prefetchApi(`/venues/${featuredVenue.id}`)}
                  className="nc-card p-4 transition duration-200 hover:-translate-y-0.5"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C084FC]">
                    {featuredVenue ? "Verified Partner" : "Venue Partnerships"}
                  </div>
                  <div className="mt-1 truncate text-sm font-bold text-white">
                    {featuredVenue ? featuredVenue.name : "List Your Venue Free"}
                  </div>
                  <div className="mt-1 truncate text-[11px] text-[#A6A3AF]">
                    {featuredVenue
                      ? featuredVenue.active_offers?.[0]?.title || featuredVenue.area
                      : "₹0 onboarding · Verified group bills"}
                  </div>
                </Link>
                <Link to="/register" className="nc-holo-card rounded-2xl p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#EC4899]">
                    Explore Free
                  </div>
                  <div className="mt-1 text-lg font-bold text-white">₹99/mo On Group Join</div>
                  <div className="text-[11px] text-[#A6A3AF]">₹29.70 wallet credit at 10</div>
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SECTION 2: THE PROBLEM NIGHT GO SOLVES */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="nc-card-elevated p-6 sm:p-8">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <Badge variant="pink">Why NIGHT GO Exists</Badge>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                New to Delhi NCR shouldn&apos;t mean staying in on Friday night.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#A6A3AF]">
                Thousands move to Delhi, Gurugram, and Noida every semester and quarter for college,
                internships, or new roles. Going out solo feels unsafe, stag entry hurts, and
                unverified social groups feel risky.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:col-span-7">
              {[
                {
                  title: "No Squad Yet?",
                  body: "Match with identity-verified students & young professionals who share your music and budget.",
                },
                {
                  title: "Unsure Where to Go?",
                  body: "Browse verified clubs, pubs, lounges, and rooftop restaurants with clear entry & cover info.",
                },
                {
                  title: "Zero Awkwardness",
                  body: "Host approval, private group polls, and attendance check-ins align the vibe before you meet.",
                },
              ].map((p) => (
                <div key={p.title} className="rounded-xl border border-white/[0.08] bg-[#111017] p-4">
                  <div className="text-sm font-bold text-white">{p.title}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A6A3AF]">{p.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: HOW NIGHT GO WORKS */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C084FC]">
              Simple 3-Step Flow
            </div>
            <h2 className="mt-1 text-2xl font-bold text-white">How NIGHT GO Works</h2>
          </div>
          <Link to="/how-it-works" className="text-xs font-semibold text-[#C084FC] hover:text-white">
            Full walkthrough →
          </Link>
        </div>
        <StaggerGrid className="grid items-stretch gap-5 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: Compass,
              title: "Verify & Browse Free",
              desc: "Sign up with your +91 mobile/email OTP, set your music & nightlife vibe, and explore Delhi NCR plans and venues free.",
            },
            {
              step: "02",
              icon: CreditCard,
              title: "Unlock With ₹99/Month Pass",
              desc: "Only when you request to join or host a verified group: complete 18+ KYC + ₹99/month pass via Razorpay/sandbox.",
            },
            {
              step: "03",
              icon: Award,
              title: "Coordinate, Go Out & Earn ₹29.70",
              desc: "Chat, vote on venues via polls, confirm attendance, unlock partner QR perks, and earn ₹29.70 credit once at 10 members.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.step}>
                <SpotlightCard className="h-full p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[#A6A3AF]">
                      {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-[#A855F7]" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A6A3AF]">{item.desc}</p>
                </SpotlightCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* SECTION 4: DISCOVER PEOPLE AND GROUPS */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C084FC]">
              Live Social Plans
            </div>
            <h2 className="mt-1 text-2xl font-bold text-white">Discover People &amp; Active Groups</h2>
          </div>
          <Link to="/plans" className="text-xs font-semibold text-[#C084FC] hover:text-white">
            Browse all groups →
          </Link>
        </div>
        {plans.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {plans.slice(0, 3).map((p) => (
              <Link
                key={p.id}
                to={`/plans/${p.id}`}
                className="nc-card flex flex-col justify-between p-5 hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="violet">{p.activity_type}</Badge>
                    <span className="text-[11px] font-semibold text-[#22C55E]">
                      {p.current_member_count}/{p.desired_capacity} members
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-white">{p.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[#A6A3AF]">{p.description}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs text-[#A6A3AF]">
                  <span>{p.meeting_area}</span>
                  <span className="font-semibold text-white">₹{p.budget_per_person_inr || 1500}</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="nc-card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <div className="text-base font-bold text-white">Be the First to Launch a Plan Tonight</div>
              <p className="mt-1 text-xs text-[#A6A3AF]">
                No open groups are listed yet. Create a verified Delhi NCR group and let our matching engine bring compatible people to you.
              </p>
            </div>
            <Link to="/create-plan" className="nc-btn-primary shrink-0 px-5 py-2.5 text-xs">
              Create Your Group <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </section>

      {/* SECTION 5: EXPLORE NIGHTLIFE ACROSS DELHI NCR */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C084FC]">
              Delhi NCR Launch Coverage
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
              Explore Nightlife Across Delhi NCR
            </h2>
          </div>
          <Link to="/venues" className="text-xs font-medium text-[#C084FC] hover:text-white">
            View all venues →
          </Link>
        </div>
        <StaggerGrid className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DELHI_NCR_ZONES.map((spot) => (
            <StaggerItem key={spot.area}>
              <Link
                to={`/venues?area=${encodeURIComponent(spot.area.split(",")[0].split(" ")[0])}`}
                onMouseEnter={() => prefetchApi("/venues")}
                className="group relative block h-56 overflow-hidden rounded-2xl border border-white/[0.08] transition duration-300 hover:-translate-y-1 hover:border-[#A855F7]/50"
              >
                <img
                  src={spot.img}
                  alt={spot.area}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/35 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <div className="text-sm font-bold text-white">{spot.area}</div>
                  <div className="text-xs text-[#A6A3AF]">{spot.vibe}</div>
                </div>
              </Link>
            </StaggerItem>
          ))}
        </StaggerGrid>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#A6A3AF]">Also live across:</span>
          {MORE_NCR_LOCATIONS.map((loc) => (
            <Link
              key={loc}
              to={`/venues?area=${encodeURIComponent(loc)}`}
              className="rounded-full border border-white/10 bg-[#191620] px-3 py-1 text-[11px] text-[#A6A3AF] transition hover:border-[#A855F7]/40 hover:text-white"
            >
              {loc}
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 6: VERIFIED COMMUNITY AND TRUST */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#22C55E]">
            Safety-First Architecture
          </div>
          <h2 className="mt-1 text-2xl font-bold text-white">Verified Community &amp; Trust Controls</h2>
        </div>
        <StaggerGrid className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ShieldCheck,
              title: "18+ KYC & Selfie Check",
              desc: "Government ID reference & liveness check with masked references—raw ID docs are never shared publicly.",
            },
            {
              icon: MessageSquare,
              title: "Host-Gated Group Chat",
              desc: "Real-time group chat, polls, and attendance confirmation unlock only for accepted group members.",
            },
            {
              icon: Lock,
              title: "Report, Block & Moderation",
              desc: "Report profiles, groups, or individual messages; instant personal blocking and admin audit trails.",
            },
            {
              icon: Award,
              title: "One-Time ₹29.70 Credit",
              desc: "Database-enforced once-per-account milestone reward when a group reaches 10 eligible members.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <StaggerItem key={item.title}>
                <SpotlightCard className="h-full p-5">
                  <Icon className="h-4 w-4 text-[#A855F7]" />
                  <h3 className="mt-3 text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#A6A3AF]">{item.desc}</p>
                </SpotlightCard>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* SECTION 7: EXCLUSIVE PARTNER OFFERS */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EC4899]">
              Verified Venue Perks
            </div>
            <h2 className="mt-1 text-2xl font-bold text-white">Exclusive Partner Offers</h2>
          </div>
          <Link to="/offers" className="text-xs font-semibold text-[#C084FC] hover:text-white">
            All approved offers →
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {offers.slice(0, 2).map((o) => (
            <Link
              key={o.id}
              to={`/venues/${o.venue_id}`}
              className="nc-holo-card flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="success">Approved Partner Offer</Badge>
                  <span className="text-xs text-[#A6A3AF]">Min group: {o.min_group_size}+</span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-white">{o.title}</h3>
                <p className="mt-1 text-xs text-[#C084FC]">
                  {o.venue_name} · {o.venue_area}
                </p>
                <p className="mt-2 text-xs text-[#A6A3AF]">{o.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-[#A6A3AF]">
                <span>Valid until {o.valid_until}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Tag className="h-3.5 w-3.5 text-[#EC4899]" /> Claim QR Pass
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 8: HOW GROUP MATCHING WORKS */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="nc-card-elevated p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Badge variant="violet">Explainable AI Matching</Badge>
              <h2 className="mt-3 text-2xl font-bold text-white">How NIGHT GO Group Matching Works</h2>
              <p className="mt-1 text-xs text-[#A6A3AF]">
                Configurable backend compatibility engine for both Group-to-Person &amp; Person-to-Group matching.
              </p>
            </div>
            <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3.5 py-2 text-[11px] text-[#F59E0B]">
              Compatibility reflects nightlife preferences only—never trust or safety.
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MATCHING_FACTORS.map((f) => (
              <div key={f.label} className="rounded-xl border border-white/[0.08] bg-[#111017] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">{f.label}</span>
                  <span className="font-mono text-xs font-bold text-[#C084FC]">{f.weight}%</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899]"
                    style={{ width: `${f.weight * 4}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#A6A3AF]">{f.desc}</p>
              </div>
            ))}
            <div className="flex flex-col justify-between rounded-xl border border-[#A855F7]/30 bg-[#191620] p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#C084FC]">
                <Sliders className="h-4 w-4" /> Host Always Decides
              </div>
              <p className="mt-2 text-[11px] text-[#A6A3AF]">
                Recommendations respect capacity, blocks, and Mixed / Women-only / Men-only settings without ever overriding host approval.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9: VENUE PARTNERSHIP SECTION */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="nc-holo-card flex flex-col items-start justify-between gap-6 rounded-2xl p-7 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <Badge variant="partner">For Delhi NCR Venues &amp; Hospitality</Badge>
            <h2 className="mt-3 text-2xl font-bold text-white">
              Bring Verified 10+ Member Groups to Your Tables
            </h2>
            <p className="mt-2 text-sm text-[#A6A3AF]">
              Pilot with <span className="font-semibold text-white">₹0 onboarding fee</span> for
              your first 3 verified groups of 10+ members. Track table reservations, validate group
              QR redemptions, and settle transparent 12–15% commission on completed eligible bills.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/become-partner" className="nc-btn-primary px-5 py-3 text-sm">
              <Building2 className="h-4 w-4" /> Partner Your Venue
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 10: FAQ */}
      <section className="relative z-10 mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C084FC]">
            Questions &amp; Answers
          </div>
          <h2 className="mt-1 text-2xl font-bold text-white">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="nc-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left"
                >
                  <span className="text-sm font-bold text-white">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#A6A3AF] transition-transform ${
                      isOpen ? "rotate-180 text-[#C084FC]" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/[0.06] px-5 py-3.5 text-xs leading-relaxed text-[#A6A3AF]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 11: FOOTER */}
      <footer className="relative z-10 mt-10 border-t border-white/[0.08] bg-[#111017]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="flex items-center gap-2.5">
                <BrandCrest size={32} />
                <span className="text-base font-extrabold text-white">NIGHT GO</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#A6A3AF]">
                Find Your People. Find Your Place. Go Out. AI-powered social nightlife discovery
                and group matching for Delhi NCR.
              </p>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-white">Platform</div>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#A6A3AF]">
                <Link to="/plans" className="hover:text-white">Explore Groups</Link>
                <Link to="/venues" className="hover:text-white">Discover Places</Link>
                <Link to="/offers" className="hover:text-white">Partner Offers</Link>
                <Link to="/how-it-works" className="hover:text-white">How It Works</Link>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-white">Company &amp; Trust</div>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#A6A3AF]">
                <Link to="/about" className="hover:text-white">About NIGHT GO</Link>
                <Link to="/safety" className="hover:text-white">Safety Centre</Link>
                <Link to="/become-partner" className="hover:text-white">Venue Partners</Link>
                <Link to="/contact" className="hover:text-white">Contact</Link>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-white">Legal</div>
              <div className="mt-3 flex flex-col gap-2 text-xs text-[#A6A3AF]">
                <Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link>
                <Link to="/privacy" className="hover:text-white">Privacy Policy (DPDP)</Link>
                <Link to="/register" className="hover:text-white">Create Free Account</Link>
                <Link to="/admin-login" className="hover:text-white">Admin Panel</Link>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-white/[0.06] pt-6 text-xs text-[#A6A3AF] sm:flex-row">
            <div>© {new Date().getFullYear()} NIGHT GO · Delhi NCR Pilot</div>
            <div className="inline-flex items-center gap-2 text-center">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
              Identity verification helps improve trust but does not guarantee another member&apos;s
              behaviour or personal safety.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
