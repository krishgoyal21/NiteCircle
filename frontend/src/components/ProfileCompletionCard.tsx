import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Circle, PartyPopper, Sparkles, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { AuthUser, ProfileCompletion } from "../types";

export const DELHI_NCR_AREAS = [
  "Hauz Khas, New Delhi",
  "Connaught Place, New Delhi",
  "Aerocity, New Delhi",
  "Saket, New Delhi",
  "Greater Kailash, New Delhi",
  "Dwarka, New Delhi",
  "Cyber Hub, Gurugram",
  "Sector 29, Gurugram",
  "Noida Sector 18",
  "Greater Noida",
];

export interface CompletionDraftInput {
  city_area?: string;
  bio?: string;
  profile_photos?: string[];
  interests?: string[];
  music_genres?: string[];
  venue_types?: string[];
}

export function computeProfileCompletion(
  user?: AuthUser | null,
  draft?: CompletionDraftInput
): ProfileCompletion {
  const area = (draft?.city_area !== undefined ? draft.city_area : user?.city_area) || "";
  const bio = (draft?.bio !== undefined ? draft.bio : user?.bio) || "";
  const photos =
    draft?.profile_photos !== undefined
      ? draft.profile_photos
      : user?.profile_photos || (user?.preferences?.profile_photos as string[]) || [];
  const interests =
    draft?.interests !== undefined ? draft.interests : user?.interests || [];
  const musicGenres =
    draft?.music_genres !== undefined
      ? draft.music_genres
      : user?.nightlife_preferences?.music_genres || [];
  const venueTypes =
    draft?.venue_types !== undefined
      ? draft.venue_types
      : user?.nightlife_preferences?.venue_types || [];

  const areaDone = area.trim().length > 0;
  const bioDone = bio.trim().length >= 10;
  const photosDone = photos.filter((p) => Boolean(p && p.trim())).length >= 1;
  const interestsDone = interests.filter((x) => Boolean(x && x.trim())).length >= 2;
  const nightlifeDone = musicGenres.length >= 1 && venueTypes.length >= 1;

  const items = [
    { key: "city_area", label: "Delhi NCR Area", weight: 20, completed: areaDone },
    { key: "bio", label: "Short Bio", weight: 20, completed: bioDone },
    { key: "photos", label: "Profile Photos", weight: 25, completed: photosDone },
    { key: "interests", label: "Social Interests", weight: 15, completed: interestsDone },
    { key: "nightlife_preferences", label: "Nightlife Vibe", weight: 20, completed: nightlifeDone },
  ];

  const percentage = items.reduce((sum, item) => sum + (item.completed ? item.weight : 0), 0);
  const displayName = (user?.username || user?.full_name || "Friend").trim();

  return {
    percentage,
    is_complete: percentage >= 100,
    greeting:
      percentage >= 100
        ? `Hey There, ${displayName}, your profile is now 100% completed!`
        : "",
    photo_count: photos.length,
    items,
  };
}

interface Props {
  user?: AuthUser | null;
  draft?: CompletionDraftInput;
  compact?: boolean;
  ctaTo?: string;
  onSelectItem?: (key: string) => void;
}

export const ProfileCompletionCard: React.FC<Props> = ({
  user,
  draft,
  compact = false,
  ctaTo,
  onSelectItem,
}) => {
  const completion = draft
    ? computeProfileCompletion(user, draft)
    : user?.profile_completion || computeProfileCompletion(user);

  const displayName = (user?.username || user?.full_name || "Friend").trim();
  const isComplete = completion.percentage >= 100;

  return (
    <AnimatePresence mode="wait">
      {isComplete ? (
        <motion.div
          key="complete-100"
          initial={{ opacity: 0, scale: 0.97, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-2xl border border-emerald-400/40 bg-gradient-to-r from-[#1a1330] via-[#131d29] to-[#1a122b] p-5 shadow-[0_0_32px_rgba(168,85,247,0.18)] sm:p-6"
        >
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full"
            style={{ background: "radial-gradient(circle, rgba(236,72,153,0.18) 0%, transparent 70%)" }}
          />
          <div
            className="pointer-events-none absolute -bottom-12 left-10 h-44 w-44 rounded-full"
            style={{ background: "radial-gradient(circle, rgba(34,197,94,0.15) 0%, transparent 70%)" }}
          />

          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 sm:items-center">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-[#A855F7]/30 via-[#EC4899]/25 to-[#22C55E]/25 text-emerald-300 shadow-inner">
                <PartyPopper className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                  <Sparkles className="h-3 w-3" /> 100% Profile Completed
                </div>
                <h3 className="mt-1.5 text-base font-extrabold tracking-tight text-white sm:text-lg">
                  Hey There, {displayName}, your profile is now 100% completed!
                </h3>
                {!compact && (
                  <p className="mt-0.5 text-xs text-slate-300">
                    Your Delhi NCR area, short bio, photos gallery, interests, and nightlife vibe are live for stronger AI group matches.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-emerald-400/30 bg-black/30 px-3.5 py-2 text-center">
                <div className="text-lg font-black text-emerald-300">100%</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Verified Fit
                </div>
              </div>
              {ctaTo && (
                <Link to={ctaTo} className="nc-btn-secondary py-2 text-xs">
                  View Profile <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="incomplete-progress"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="nc-card space-y-4 border-[#A855F7]/30 bg-gradient-to-br from-[#141122] to-[#0f0e17] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C084FC]">
                <Sparkles className="h-3.5 w-3.5 text-[#EC4899]" /> Profile Completion Progress
              </div>
              <h3 className="mt-1 text-base font-extrabold text-white sm:text-lg">
                Your profile is <span className="text-[#C084FC]">{completion.percentage}%</span> completed
              </h3>
              <p className="mt-0.5 text-xs text-[#A6A3AF]">
                Add your Delhi NCR area, short bio, photos, and nightlife vibe to reach 100%.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-[#A855F7]/35 bg-[#191620] px-3.5 py-2 text-right">
                <div className="text-xl font-black text-white">{completion.percentage}%</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A6A3AF]">
                  of 100%
                </div>
              </div>
              {ctaTo && (
                <Link to={ctaTo} className="nc-btn-primary py-2 text-xs">
                  Complete Profile <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Animated Gradient Bar */}
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#A855F7] via-[#EC4899] to-[#22C55E]"
              initial={{ width: 0 }}
              animate={{ width: `${completion.percentage}%` }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>

          {!compact && (
            <div className="flex flex-wrap gap-2">
              {completion.items.map((item) => {
                const Tag = onSelectItem ? "button" : "div";
                return (
                  <Tag
                    key={item.key}
                    type={onSelectItem ? "button" : undefined}
                    onClick={onSelectItem ? () => onSelectItem(item.key) : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      item.completed
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                        : "border-white/10 bg-[#0b0a10] text-slate-300 hover:border-[#A855F7]/50 hover:text-white"
                    }`}
                  >
                    {item.completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    )}
                    <span>{item.label}</span>
                    <span className="text-[10px] opacity-75">
                      {item.completed ? "Done" : `+${item.weight}%`}
                    </span>
                  </Tag>
                );
              })}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
