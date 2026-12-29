import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  UserCheck,
  Shield,
  Trash2,
  Music,
  CreditCard,
  Bookmark,
  Bell,
  Flag,
  Ban,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { compressImageToDataUrl } from "../utils/imageUpload";
import { Badge } from "../components/Badge";
import {
  ProfileCompletionCard,
  DELHI_NCR_AREAS,
  computeProfileCompletion,
} from "../components/ProfileCompletionCard";
import { ProfilePhotoGallery } from "../components/ProfilePhotoGallery";

const MUSIC_OPTIONS = ["Bollywood", "EDM", "Punjabi", "Hip-hop", "Techno", "Live music"];
const VENUE_OPTIONS = ["Clubs", "Pubs", "Lounges", "Rooftop parties"];
const QUICK_INTERESTS = [
  "Clubbing",
  "Night-out",
  "Dinner",
  "Parties",
  "Night Drives",
  "Concerts",
  "Rooftops",
  "Casual Meetups",
  "Jazz & Vinyl",
  "Standup",
];

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState<"profile" | "preferences" | "payments" | "saved" | "safety">("profile");

  const [bio, setBio] = useState(user?.bio || "");
  const [cityArea, setCityArea] = useState(user?.city_area || "");
  const [gender, setGender] = useState(user?.gender || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || "");
  const [profilePhotos, setProfilePhotos] = useState<string[]>(
    user?.profile_photos || (user?.preferences?.profile_photos as string[]) || []
  );
  const [interestsText, setInterestsText] = useState((user?.interests || []).join(", "));

  // Privacy & Notification settings
  const [showAge, setShowAge] = useState(user?.privacy_settings?.show_age ?? true);
  const [showArea, setShowArea] = useState(user?.privacy_settings?.show_city_area ?? true);
  const [showInterests, setShowInterests] = useState(user?.privacy_settings?.show_interests ?? true);
  const [showJoined, setShowJoined] = useState(user?.privacy_settings?.show_joined_groups ?? true);
  const [notifEmail, setNotifEmail] = useState(user?.notification_settings?.email ?? true);
  const [notifRecs, setNotifRecs] = useState(user?.notification_settings?.recommendations ?? true);

  // Nightlife preferences
  const [musicGenres, setMusicGenres] = useState<string[]>(user?.nightlife_preferences?.music_genres || []);
  const [venueTypes, setVenueTypes] = useState<string[]>(user?.nightlife_preferences?.venue_types || []);
  const [budget, setBudget] = useState<number>(user?.nightlife_preferences?.budget_per_night_inr || 2000);
  const [groupSize, setGroupSize] = useState<string>(user?.nightlife_preferences?.preferred_group_size || "5-8");
  const [socialStyle, setSocialStyle] = useState<string>(user?.nightlife_preferences?.social_style || "Relaxed Social & Live Gigs");
  const [availability, setAvailability] = useState<string>(user?.nightlife_preferences?.availability || "Weekend");

  // Extra data
  const [payments, setPayments] = useState<any[]>([]);
  const [savedVenues, setSavedVenues] = useState<any[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<any[]>([]);
  const [myReports, setMyReports] = useState<any[]>([]);

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [ackGroupsDeleted, setAckGroupsDeleted] = useState(false);
  const [ackNonRefundable, setAckNonRefundable] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    apiRequest<{ payments: any[] }>("/auth/payments").then((r) => setPayments(r.payments || [])).catch(() => {});
    apiRequest<{ venues: any[] }>("/venues/saved").then((r) => setSavedVenues(r.venues || [])).catch(() => {});
    apiRequest<{ blocked_users: any[] }>("/safety/blocks").then((r) => setBlockedUsers(r.blocked_users || [])).catch(() => {});
    apiRequest<{ reports: any[] }>("/safety/my-reports").then((r) => setMyReports(r.reports || [])).catch(() => {});
  }, []);

  const parsedInterests = interestsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleInterestTag = (tag: string) => {
    const exists = parsedInterests.some((t) => t.toLowerCase() === tag.toLowerCase());
    const next = exists
      ? parsedInterests.filter((t) => t.toLowerCase() !== tag.toLowerCase())
      : [...parsedInterests, tag];
    setInterestsText(next.join(", "));
  };

  const syncPhotosToServer = async (nextPhotos: string[], nextAvatar?: string) => {
    setError("");
    setFeedback("");
    const prevPhotos = profilePhotos;
    const prevAvatar = avatarUrl;
    setProfilePhotos(nextPhotos);
    if (nextAvatar !== undefined) setAvatarUrl(nextAvatar);
    try {
      await apiRequest("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          profile_photos: nextPhotos,
          ...(nextAvatar !== undefined ? { avatar_url: nextAvatar } : {}),
        }),
      });
      await refreshUser();
      const liveCompletion = computeProfileCompletion(user, {
        city_area: cityArea,
        bio,
        profile_photos: nextPhotos,
        interests: parsedInterests,
        music_genres: musicGenres,
        venue_types: venueTypes,
      });
      setFeedback(
        liveCompletion.percentage >= 100
          ? liveCompletion.greeting
          : `Photos updated! Your profile is now ${liveCompletion.percentage}% completed.`
      );
    } catch (err: any) {
      setProfilePhotos(prevPhotos);
      setAvatarUrl(prevAvatar);
      setError(err.message || "Failed to save profile photos.");
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback("");
    setError("");
    try {
      const res = await apiRequest<{ user: any }>("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          bio,
          city_area: cityArea,
          gender,
          avatar_url: avatarUrl,
          profile_photos: profilePhotos,
          interests: parsedInterests,
          privacy_settings: {
            show_age: showAge,
            show_city_area: showArea,
            show_interests: showInterests,
            show_joined_groups: showJoined,
          },
          notification_settings: {
            email: notifEmail,
            recommendations: notifRecs,
            in_app: true,
          },
          nightlife_preferences: {
            music_genres: musicGenres,
            venue_types: venueTypes,
            budget_per_night_inr: Number(budget),
            preferred_group_size: groupSize,
            social_style: socialStyle,
            availability,
            preferred_areas: cityArea ? [cityArea.split(",")[0]] : [],
          },
        }),
      });
      await refreshUser();
      const pct = res.user?.profile_completion?.percentage ?? 0;
      const greeting = res.user?.profile_completion?.greeting;
      setFeedback(
        pct >= 100 && greeting
          ? greeting
          : `Profile saved! Your profile is now ${pct}% completed.`
      );
    } catch (err: any) {
      setError(err.message);
    }
  };

  const unblock = async (blockedId: number) => {
    await apiRequest(`/safety/unblock/${blockedId}`, { method: "DELETE" });
    setBlockedUsers((prev) => prev.filter((b) => b.blocked_user?.id !== blockedId));
  };

  const submitDeletionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError("");
    if (!ackGroupsDeleted || !ackNonRefundable) {
      setDeleteError(
        "Please accept both Account Deletion Terms: all your groups will be deleted and account funds are non-refundable."
      );
      return;
    }
    setDeleting(true);
    try {
      await apiRequest("/auth/account/delete-request", {
        method: "POST",
        body: JSON.stringify({
          reason: deleteReason.trim() || "Member requested account deletion",
          terms_accepted: true,
          groups_deletion_acknowledged: ackGroupsDeleted,
          non_refundable_acknowledged: ackNonRefundable,
        }),
      });
      await refreshUser();
      setDeleteOpen(false);
      setDeleteReason("");
      setAckGroupsDeleted(false);
      setAckNonRefundable(false);
      setFeedback(
        "Account deletion request sent to the Admin Panel. Upon admin processing, all your groups will be deleted and account funds will not be refunded."
      );
    } catch (err: any) {
      setDeleteError(err.message || "Failed to submit account deletion request.");
    } finally {
      setDeleting(false);
    }
  };

  const toggleArr = (arr: string[], setArr: (v: string[]) => void, val: string) => {
    setArr(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="nc-card-elevated flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          {avatarUrl || user?.avatar_url ? (
            <img
              src={avatarUrl || user?.avatar_url}
              alt={user?.full_name}
              className="h-14 w-14 rounded-2xl border border-[#A855F7]/40 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#A855F7] to-[#EC4899] text-lg font-extrabold text-white">
              {user?.full_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-xl font-extrabold text-white">{user?.full_name}</h1>
            <div className="text-xs text-[#A6A3AF]">
              {user?.email} · {user?.phone}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge variant={user?.is_eligible_member ? "verified" : "pending"} icon="shield">
                {user?.verification_badge}
              </Badge>
              <Badge variant="neutral">Status: {user?.account_status}</Badge>
              <label className="cursor-pointer rounded-lg border border-white/15 bg-[#111017] px-2.5 py-0.5 text-[11px] font-semibold text-[#C084FC] hover:border-[#A855F7]">
                Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const compressed = await compressImageToDataUrl(file, 480, 0.78);
                      const nextPhotos = profilePhotos.includes(compressed)
                        ? profilePhotos
                        : [compressed, ...profilePhotos].slice(0, 6);
                      await syncPhotosToServer(nextPhotos, compressed);
                    } catch (err: any) {
                      setError(err.message);
                    }
                  }}
                />
              </label>
              <Link to="/onboarding" className="text-[11px] font-semibold text-[#C084FC] hover:underline">
                Onboarding Wizard →
              </Link>
            </div>
          </div>
        </div>
        <UserCheck className="h-6 w-6 text-[#A855F7]" />
      </div>

      <ProfileCompletionCard
        user={user}
        draft={{
          city_area: cityArea,
          bio,
          profile_photos: profilePhotos,
          interests: parsedInterests,
          music_genres: musicGenres,
          venue_types: venueTypes,
        }}
        onSelectItem={(key) => {
          setTab(key === "nightlife_preferences" ? "preferences" : "profile");
        }}
      />

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "profile", label: "Profile & Privacy" },
          { id: "preferences", label: "Nightlife Preferences" },
          { id: "payments", label: "₹99 Payment History" },
          { id: "saved", label: `Saved Venues (${savedVenues.length})` },
          { id: "safety", label: "Blocked & Reports" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "border-[#A855F7] bg-[#A855F7]/20 text-white"
                : "border-white/10 bg-[#111017] text-[#A6A3AF] hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3 text-xs text-white">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {tab === "profile" && (
        <form onSubmit={saveProfile} className="nc-card space-y-5 p-6">
          <h2 className="text-base font-bold text-white">Complete Your Profile, Photos &amp; Privacy</h2>

          <ProfilePhotoGallery
            photos={profilePhotos}
            avatarUrl={avatarUrl}
            onChange={syncPhotosToServer}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Delhi NCR Area (+20%)</label>
              <select value={cityArea} onChange={(e) => setCityArea(e.target.value)} className="nc-input">
                <option value="">Select your Delhi NCR area...</option>
                {!cityArea || DELHI_NCR_AREAS.includes(cityArea) ? null : (
                  <option value={cityArea}>{cityArea}</option>
                )}
                {DELHI_NCR_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Gender (Voluntary)</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="nc-input">
                <option value="">Prefer not to specify</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-binary">Non-binary</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#A6A3AF]">
              Short Bio (+20% · min 10 characters)
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell verified members your vibe, music taste, or favorite Delhi NCR hangout spots..."
              className="nc-input"
            />
          </div>
          <div className="space-y-2">
            <label className="block text-xs text-[#A6A3AF]">
              Social Interests (+15% · pick at least 2 or type comma-separated)
            </label>
            <div className="flex flex-wrap gap-2">
              {QUICK_INTERESTS.map((tag) => {
                const selected = parsedInterests.some((t) => t.toLowerCase() === tag.toLowerCase());
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInterestTag(tag)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      selected
                        ? "border-[#A855F7] bg-[#A855F7]/20 text-white"
                        : "border-white/10 bg-[#0b0a10] text-[#A6A3AF] hover:text-white"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
            <input
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Clubbing, Dinner, Rooftops..."
              className="nc-input"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#111017] p-4 text-xs text-[#A6A3AF]">
              <div className="flex items-center gap-2 font-bold text-white">
                <Shield className="h-4 w-4 text-[#A855F7]" /> Privacy Controls
              </div>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showAge} onChange={(e) => setShowAge(e.target.checked)} />
                Show my age on my verified profile
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showArea} onChange={(e) => setShowArea(e.target.checked)} />
                Show my neighborhood area publicly
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showInterests} onChange={(e) => setShowInterests(e.target.checked)} />
                Show my music &amp; social interests
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={showJoined} onChange={(e) => setShowJoined(e.target.checked)} />
                Show public groups I&apos;ve joined
              </label>
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#111017] p-4 text-xs text-[#A6A3AF]">
              <div className="flex items-center gap-2 font-bold text-white">
                <Bell className="h-4 w-4 text-[#EC4899]" /> Notification Preferences
              </div>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={notifEmail} onChange={(e) => setNotifEmail(e.target.checked)} />
                Email OTP &amp; security notifications
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={notifRecs} onChange={(e) => setNotifRecs(e.target.checked)} />
                AI group match &amp; venue offer alerts
              </label>
            </div>
          </div>

          <button type="submit" className="nc-btn-primary">
            Save Profile Changes
          </button>
        </form>
      )}

      {tab === "preferences" && (
        <form onSubmit={saveProfile} className="nc-card space-y-5 p-6">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Music className="h-4 w-4 text-[#C084FC]" /> Nightlife Preferences (Powers AI Matching)
          </div>
          <div>
            <label className="mb-2 block text-xs text-[#A6A3AF]">Music Genres</label>
            <div className="flex flex-wrap gap-2">
              {MUSIC_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleArr(musicGenres, setMusicGenres, m)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    musicGenres.includes(m) ? "border-[#A855F7] bg-[#A855F7]/20 text-white" : "border-white/10 text-[#A6A3AF]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-2 block text-xs text-[#A6A3AF]">Venue Types</label>
            <div className="flex flex-wrap gap-2">
              {VENUE_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => toggleArr(venueTypes, setVenueTypes, v)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    venueTypes.includes(v) ? "border-[#EC4899] bg-[#EC4899]/20 text-white" : "border-white/10 text-[#A6A3AF]"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Budget Per Night (₹)</label>
              <input type="number" min={500} step={250} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="nc-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Preferred Group Size</label>
              <select value={groupSize} onChange={(e) => setGroupSize(e.target.value)} className="nc-input">
                <option value="2-4">Cozy (2–4)</option>
                <option value="5-8">Balanced (5–8)</option>
                <option value="8-10">Large (8–10+)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Social Style</label>
              <select value={socialStyle} onChange={(e) => setSocialStyle(e.target.value)} className="nc-input">
                <option value="High-Energy Club & Rooftop">High-Energy Club &amp; Rooftop</option>
                <option value="Relaxed Social & Live Gigs">Relaxed Social &amp; Live Gigs</option>
                <option value="Networking & Conversations">Networking &amp; Conversations</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Availability</label>
              <select value={availability} onChange={(e) => setAvailability(e.target.value)} className="nc-input">
                <option value="Tonight">Tonight</option>
                <option value="Tomorrow">Tomorrow</option>
                <option value="Weekend">Weekend</option>
                <option value="Flexible">Flexible</option>
              </select>
            </div>
          </div>
          <button type="submit" className="nc-btn-primary">Update Nightlife Preferences</button>
        </form>
      )}

      {tab === "payments" && (
        <div className="nc-card space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <CreditCard className="h-4 w-4 text-[#22C55E]" /> ₹99 Participation Payment History
            </h2>
            <Link to="/payment" className="nc-btn-secondary py-1.5 text-xs">
              Payment Status
            </Link>
          </div>
          <p className="text-xs text-[#A6A3AF]">
            This is kept completely separate from your promotional Shared Group Wallet. Once verified and paid, you are never charged repeatedly.
          </p>
          {payments.length === 0 ? (
            <p className="text-xs text-[#A6A3AF]">No payment transactions yet (exploring is free).</p>
          ) : (
            <div className="space-y-2.5">
              {payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#111017] p-3.5 text-xs">
                  <div>
                    <div className="font-mono font-bold text-white">{p.provider_order_id}</div>
                    <div className="text-[11px] text-[#A6A3AF]">
                      {p.provider_name} · {p.provider_payment_id || "Pending"} · {p.created_at.slice(0, 10)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-white">₹{p.amount_inr.toFixed(2)}</div>
                    <Badge variant={p.status === "paid" ? "success" : "warning"}>{p.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "saved" && (
        <div className="nc-card space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Bookmark className="h-4 w-4 text-[#EC4899]" /> Saved Delhi NCR Places
          </h2>
          {savedVenues.length === 0 ? (
            <p className="text-xs text-[#A6A3AF]">
              No saved venues yet. Bookmark any venue on the <Link to="/venues" className="text-[#C084FC] underline">Places</Link> page.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {savedVenues.map((v) => (
                <Link key={v.id} to={`/venues/${v.id}`} className="rounded-xl border border-white/10 bg-[#111017] p-4 text-xs hover:border-[#A855F7]/40">
                  <div className="font-bold text-white">{v.name}</div>
                  <div className="text-[#A6A3AF]">{v.area} · {v.category}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "safety" && (
        <div className="space-y-4">
          <div className="nc-card space-y-3 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Ban className="h-4 w-4 text-rose-400" /> Blocked Users ({blockedUsers.length})
            </h2>
            {blockedUsers.length === 0 ? (
              <p className="text-xs text-[#A6A3AF]">You have not blocked any accounts.</p>
            ) : (
              blockedUsers.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111017] p-3 text-xs">
                  <span className="font-semibold text-white">{b.blocked_user?.full_name || "User"}</span>
                  <button onClick={() => unblock(b.blocked_user?.id)} className="nc-btn-secondary py-1 text-xs">
                    Unblock
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="nc-card space-y-3 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Flag className="h-4 w-4 text-[#F59E0B]" /> Report History ({myReports.length})
            </h2>
            {myReports.length === 0 ? (
              <p className="text-xs text-[#A6A3AF]">No submitted safety reports.</p>
            ) : (
              myReports.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111017] p-3 text-xs">
                  <div>
                    <div className="font-semibold text-white">{r.reason}</div>
                    <div className="text-[11px] text-[#A6A3AF]">Target: {r.target_type} #{r.target_id}</div>
                  </div>
                  <Badge variant="warning">{r.status}</Badge>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <div className="nc-card flex flex-wrap items-center justify-between gap-4 border-rose-500/30 p-6">
        <div>
          <h3 className="text-sm font-bold text-rose-200">Account Deletion Request &amp; Terms</h3>
          <p className="mt-1 text-xs text-[#A6A3AF]">
            Managed via the NIGHT GO Admin Panel. By deleting your account,{" "}
            <strong className="text-rose-200">all groups you created will be permanently deleted</strong>{" "}
            and <strong className="text-rose-200">all account funds &amp; fees will NOT be refunded</strong>.
          </p>
        </div>
        {user?.account_status === "deletion_requested" ? (
          <Badge variant="danger">Deletion Pending Admin Review</Badge>
        ) : (
          <button onClick={() => setDeleteOpen(true)} className="nc-btn-secondary border-rose-500/40 text-xs text-rose-300">
            <Trash2 className="h-3.5 w-3.5" /> Request Account Deletion
          </button>
        )}
      </div>

      {deleteOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center overflow-y-auto bg-black/80 p-3 sm:p-5"
          onClick={() => setDeleteOpen(false)}
        >
          <form
            onSubmit={submitDeletionRequest}
            onClick={(e) => e.stopPropagation()}
            className="nc-card-elevated my-auto max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto border-rose-500/35 p-5 sm:p-6"
          >
            <div>
              <h3 className="text-lg font-extrabold text-white">
                Account Deletion — Terms &amp; Conditions
              </h3>
              <p className="mt-1 text-xs text-[#A6A3AF]">
                Deletion requests are reviewed and executed from the separate NIGHT GO Admin Panel.
                Please review and accept these mandatory conditions:
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-100">
              <div>
                <strong>1. All Your Groups Will Be Deleted:</strong> Every plan and group hosted by
                your account (including group chats, polls, and memberships) will be permanently
                deleted, and you will be removed from all joined groups.
              </div>
              <div>
                <strong>2. Account Funds Will Not Be Refunded:</strong> Any ₹99 membership fees,
                Shared Group Wallet promotional credits (₹29.70), and pending balances are strictly{" "}
                <strong>non-refundable</strong> and permanently forfeited upon deletion.
              </div>
              <div>
                <strong>3. Admin Panel Execution:</strong> Anonymized ledger audit records may remain
                retained strictly as required by Indian law.
              </div>
            </div>

            {deleteError && (
              <div className="rounded-xl border border-rose-500/50 bg-rose-500/15 p-3 text-xs text-rose-200">
                {deleteError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Reason for Deleting Account (Optional)
              </label>
              <textarea
                rows={2}
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Tell the NIGHT GO team why you are deleting your account..."
                className="nc-input text-xs"
              />
            </div>

            <div className="space-y-2.5 text-xs text-slate-200">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-[#111017] p-3">
                <input
                  type="checkbox"
                  checked={ackGroupsDeleted}
                  onChange={(e) => setAckGroupsDeleted(e.target.checked)}
                  className="mt-0.5 rounded border-slate-600 text-rose-500"
                />
                <span>
                  I understand and accept that <strong>all groups I created will be permanently deleted</strong>.
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-[#111017] p-3">
                <input
                  type="checkbox"
                  checked={ackNonRefundable}
                  onChange={(e) => setAckNonRefundable(e.target.checked)}
                  className="mt-0.5 rounded border-slate-600 text-rose-500"
                />
                <span>
                  I understand and accept that <strong>my account funds and paid fees will NOT be refunded</strong>.
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="nc-btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting || !ackGroupsDeleted || !ackNonRefundable}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleting ? "Submitting..." : "Accept Terms & Request Deletion"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
