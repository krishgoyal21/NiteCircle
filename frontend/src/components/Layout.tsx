import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home,
  Compass,
  PlusCircle,
  Users,
  MessageSquare,
  MapPin,
  Wallet,
  Bell,
  User as UserIcon,
  ShieldAlert,
  Building2,
  LayoutDashboard,
  BadgeCheck,
  BarChart3,
  LogOut,
  Menu,
  X,
  Tag,
  Crown,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { prefetchApi } from "../api/client";
import { AmbientBackdrop, LivePulse, PageFade, BrandWordmark } from "./MotionPrimitives";

interface NavItem {
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  badge?: number;
}

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, unreadNotifications, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const memberNav: NavItem[] = [
    { label: "Discover", to: "/home", icon: Home },
    { label: "Explore Groups", to: "/plans", icon: Compass },
    { label: "Create Group", to: "/create-plan", icon: PlusCircle },
    { label: "Host Dashboard", to: "/host-dashboard", icon: Crown },
    { label: "My Groups", to: "/my-groups", icon: Users },
    { label: "Chats", to: "/messages", icon: MessageSquare },
    { label: "Places", to: "/venues", icon: MapPin },
    { label: "Offers", to: "/offers", icon: Tag },
    { label: "Shared Wallet", to: "/wallet", icon: Wallet },
    { label: "Notifications", to: "/notifications", icon: Bell, badge: unreadNotifications },
    { label: "Profile", to: "/profile", icon: UserIcon },
    { label: "Safety Centre", to: "/safety", icon: ShieldAlert },
  ];

  const partnerNav: NavItem[] = [
    { label: "Partner Dashboard", to: "/partner", icon: LayoutDashboard },
    { label: "Places", to: "/venues", icon: MapPin },
    { label: "Offers", to: "/offers", icon: Tag },
    { label: "Safety Centre", to: "/safety", icon: ShieldAlert },
  ];

  const adminNav: NavItem[] = [
    { label: "Admin Console", to: "/admin", icon: LayoutDashboard },
    { label: "Analytics & BI", to: "/admin/analytics", icon: BarChart3 },
    { label: "Explore Groups", to: "/plans", icon: Compass },
    { label: "Places", to: "/venues", icon: MapPin },
    { label: "Offers", to: "/offers", icon: Tag },
    { label: "Partner Portal", to: "/partner", icon: Building2 },
    { label: "Shared Wallet", to: "/wallet", icon: Wallet },
    { label: "Safety Centre", to: "/safety", icon: ShieldAlert },
  ];

  const isUnapprovedMember =
    Boolean(user) &&
    (user?.role === "member" || user?.role === "host") &&
    user?.verification_status !== "approved";

  const pendingMemberNav: NavItem[] = [
    { label: "Verification Status", to: "/verification-status", icon: BadgeCheck },
    { label: "OTP Verification", to: "/otp-verify", icon: ShieldAlert },
    { label: "Safety Centre", to: "/safety", icon: ShieldAlert },
  ];

  const navItems =
    user?.role === "admin"
      ? adminNav
      : user?.role === "venue_partner"
      ? partnerNav
      : isUnapprovedMember
      ? pendingMemberNav
      : memberNav;

  const mobileBottomNav: NavItem[] =
    user?.role === "admin"
      ? [
          { label: "Admin", to: "/admin", icon: LayoutDashboard },
          { label: "Analytics", to: "/admin/analytics", icon: BarChart3 },
          { label: "Groups", to: "/plans", icon: Compass },
          { label: "Places", to: "/venues", icon: MapPin },
          { label: "Safety", to: "/safety", icon: ShieldAlert },
        ]
      : user?.role === "venue_partner"
      ? [
          { label: "Portal", to: "/partner", icon: LayoutDashboard },
          { label: "Places", to: "/venues", icon: MapPin },
          { label: "Offers", to: "/offers", icon: Tag },
          { label: "Profile", to: "/profile", icon: UserIcon },
        ]
      : isUnapprovedMember
      ? [
          { label: "Verification", to: "/verification-status", icon: BadgeCheck },
          { label: "OTP", to: "/otp-verify", icon: ShieldAlert },
          { label: "Safety", to: "/safety", icon: ShieldAlert },
        ]
      : user
      ? [
          { label: "Discover", to: "/home", icon: Home },
          { label: "Create", to: "/create-plan", icon: PlusCircle },
          { label: "Places", to: "/venues", icon: MapPin },
          { label: "Chats", to: "/messages", icon: MessageSquare },
          { label: "Profile", to: "/profile", icon: UserIcon },
        ]
      : [
          { label: "Groups", to: "/plans", icon: Compass },
          { label: "Places", to: "/venues", icon: MapPin },
          { label: "Offers", to: "/offers", icon: Tag },
          { label: "Safety", to: "/safety", icon: ShieldAlert },
          { label: "Sign In", to: "/login", icon: UserIcon },
        ];

  const prefetchRoute = (to: string) => {
    if (to === "/plans") prefetchApi("/plans");
    else if (to === "/venues") prefetchApi("/venues");
    else if (to === "/my-groups") prefetchApi("/plans/my-groups");
    else if (to === "/messages") prefetchApi("/chats");
    else if (to === "/wallet") prefetchApi("/wallet");
    else if (to === "/notifications") prefetchApi("/wallet/notifications");
    else if (to === "/home") {
      prefetchApi("/plans");
      prefetchApi("/venues");
      prefetchApi("/wallet");
    }
  };

  const isActive = (to: string) =>
    location.pathname === to ||
    (to !== "/home" && to !== "/admin" && location.pathname.startsWith(to + "/"));

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate("/");
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full max-w-full flex-col overflow-x-clip bg-[#07070b] text-white lg:flex-row">
      <AmbientBackdrop />

      {/* Mobile Header */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-white/[0.07] bg-[#0a090f] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#191620] text-[#A6A3AF] transition hover:border-[#A855F7]/50 hover:text-white active:scale-95"
            aria-label="Go Back"
            title="Go Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <Link to={user ? "/home" : "/"} className="flex items-center">
            <BrandWordmark height={32} />
          </Link>
        </div>
        <div className="flex items-center gap-2">
          {user && (
            <Link
              to="/notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#191620] text-[#A6A3AF] transition hover:border-[#A855F7]/50 hover:text-white"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EC4899] px-1 text-[10px] font-bold text-white">
                  {unreadNotifications}
                </span>
              )}
            </Link>
          )}
          {!user && (
            <Link to="/register" className="nc-btn-primary min-h-[34px] px-3 py-1.5 text-xs">
              Join Free
            </Link>
          )}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#191620] text-white transition hover:border-[#A855F7]/50"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-black/75 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 shrink-0 flex-col border-r border-white/[0.06] bg-[#0b0a10] transition-transform duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[252px] lg:translate-x-0 ${
          mobileOpen ? "flex translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-4">
          <Link
            to={user ? "/home" : "/"}
            onClick={() => setMobileOpen(false)}
            className="group flex flex-col gap-1"
          >
            <BrandWordmark height={36} />
            <div className="pl-0.5">
              <LivePulse label={user?.city_area?.split(",")[0] || "Delhi NCR"} color="violet" />
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 lg:hidden"
            aria-label="Close Menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onMouseEnter={() => prefetchRoute(item.to)}
                onClick={() => setMobileOpen(false)}
                className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                  active
                    ? "text-white"
                    : "text-slate-400 hover:bg-white/[0.03] hover:text-slate-100"
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="activeNavPill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.05]"
                  >
                    <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[#8B5CF6]" />
                  </motion.div>
                )}
                <span className="relative z-10 flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 transition-colors duration-150 ${
                      active ? "text-[#C084FC]" : "text-slate-500 group-hover:text-slate-300"
                    }`}
                  />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="relative z-10 rounded-full bg-[#8B5CF6]/20 px-2 py-0.5 text-[11px] font-semibold text-[#C084FC] ring-1 ring-[#8B5CF6]/30">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}

          {user?.role !== "venue_partner" && user?.role !== "admin" && (
            <div className="my-3 border-t border-white/[0.06] pt-3">
              <Link
                to="/become-partner"
                onClick={() => setMobileOpen(false)}
                className={`group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                  location.pathname === "/become-partner"
                    ? "border border-white/[0.08] bg-white/[0.05] text-white"
                    : "text-slate-400 hover:bg-white/[0.03] hover:text-slate-100"
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0 text-[#A855F7]/80 transition-colors group-hover:text-[#C084FC]" />
                Partner Your Venue
              </Link>
            </div>
          )}
        </nav>

        <div className="border-t border-white/[0.06] p-3.5">
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5">
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#8B5CF6]/30 bg-[#1B1828] text-xs font-semibold text-violet-200">
                    {user.full_name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-white">{user.full_name}</div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-400">
                    <BadgeCheck
                      className={`h-3 w-3 ${
                        user.is_eligible_member ? "text-emerald-400" : "text-amber-400"
                      }`}
                    />
                    <span className="capitalize">{user.role.replace("_", " ")}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs font-medium text-slate-400 transition hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="nc-btn-secondary w-full py-2 text-xs"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="nc-btn-primary w-full py-2 text-xs"
              >
                Join NIGHT GO Free
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-5 sm:px-8 sm:py-8 lg:px-10 lg:py-9">
          <div className="mb-4 flex items-center sm:mb-6">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#12111a] px-3.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-white/20 hover:text-white active:scale-95"
              aria-label="Go Back"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          </div>
          <PageFade key={location.pathname}>{children}</PageFade>
        </main>
        <footer className="border-t border-white/[0.06] bg-[#07070b] px-5 py-5 text-xs text-[#A6A3AF] sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-[1360px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="font-semibold text-white">NIGHT GO · Delhi NCR</span> — Find Your People. Find Your Place. Go Out.
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px]">
              <Link to="/about" className="hover:text-white">About</Link>
              <Link to="/how-it-works" className="hover:text-white">How It Works</Link>
              <Link to="/safety" className="hover:text-white">Safety Centre</Link>
              <Link to="/contact" className="hover:text-white">Contact</Link>
              <Link to="/terms" className="hover:text-white">Terms</Link>
              <Link to="/privacy" className="hover:text-white">Privacy</Link>
            </div>
          </div>
          <div className="mx-auto mt-2 max-w-[1360px] text-[11px] text-[#A6A3AF]/80">
            NIGHT GO is a social nightlife discovery and group-matching platform (NOT a dating app). Identity verification helps improve trust but does not guarantee another member&apos;s behaviour or personal safety.
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#0b0a10]/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around">
          {mobileBottomNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex min-h-[46px] min-w-[58px] flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold transition-transform duration-100 active:scale-95 ${
                  active ? "bg-[#A855F7]/15 text-violet-200" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {active && (
                  <span className="absolute top-0.5 h-0.5 w-6 rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899]" />
                )}
                <Icon className={`h-5 w-5 ${active ? "text-[#C084FC]" : "text-slate-400"}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
