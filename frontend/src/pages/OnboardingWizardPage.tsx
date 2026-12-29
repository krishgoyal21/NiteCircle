import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Sparkles,
  Smartphone,
  ShieldCheck,
  User,
  Music,
  CheckCircle2,
  ArrowRight,
  Compass,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { KycVerificationForm } from "../components/KycVerificationForm";
import {
  ProfileCompletionCard,
  DELHI_NCR_AREAS,
} from "../components/ProfileCompletionCard";
import { ProfilePhotoGallery } from "../components/ProfilePhotoGallery";

const MUSIC_OPTIONS = ["Bollywood", "EDM", "Punjabi", "Hip-hop", "Techno", "Live music"];
const VENUE_OPTIONS = ["Clubs", "Pubs", "Lounges", "Rooftop parties"];

export const OnboardingWizardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const reqStep = Number(searchParams.get("step") || 0);
  const defaultStep = !user?.otp_verified ? 1 : !user?.liveness_passed ? 2 : 3;
  const [step, setStep] = useState<number>(
    reqStep >= 1 && reqStep <= 5 ? reqStep : defaultStep
  );
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Step 1: OTP
  const [otpChannel, setOtpChannel] = useState<"email" | "sms">("email");
  const [otpCode, setOtpCode] = useState("");
  const [devPreview, setDevPreview] = useState("");

  // Step 3: Profile
  const [cityArea, setCityArea] = useState(user?.city_area || "");
  const [gender, setGender] = useState(user?.gender || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || "");
  const [profilePhotos, setProfilePhotos] = useState<string[]>(
    user?.profile_photos || (user?.preferences?.profile_photos as string[]) || []
  );
  const [interestsText, setInterestsText] = useState((user?.interests || []).join(", "));

  // Step 4: Nightlife Preferences
  const [musicGenres, setMusicGenres] = useState<string[]>(
    user?.nightlife_preferences?.music_genres || ["Bollywood", "EDM"]
  );
  const [venueTypes, setVenueTypes] = useState<string[]>(
    user?.nightlife_preferences?.venue_types || ["Clubs", "Rooftop parties"]
  );
  const [budget, setBudget] = useState<number>(user?.nightlife_preferences?.budget_per_night_inr || 2000);
  const [groupSize, setGroupSize] = useState<string>(user?.nightlife_preferences?.preferred_group_size || "5-8");
  const [socialStyle, setSocialStyle] = useState<string>(
    user?.nightlife_preferences?.social_style || "High-Energy Club & Rooftop"
  );
  const [availability, setAvailability] = useState<string>(
    user?.nightlife_preferences?.availability || "Weekend"
  );

  const toggleItem = (list: string[], setList: (v: string[]) => void, val: string) => {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const sendOtp = async () => {
    setError("");
    setLoading(true);
    const identifier = otpChannel === "email" ? user?.email : user?.phone;
    try {
      const res = await apiRequest<any>("/auth/otp/send", {
        method: "POST",
        body: JSON.stringify({ identifier, channel: otpChannel }),
      });
      setMsg(res.message);
      if (res.sandbox_otp_preview) {
        setDevPreview(res.sandbox_otp_preview);
        setOtpCode(res.sandbox_otp_preview);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const identifier = otpChannel === "email" ? user?.email : user?.phone;
    try {
      await apiRequest("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ identifier, code: otpCode }),
      });
      await refreshUser();
      setStep(2);
      setMsg("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const parsedInterests = interestsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const saveProfileStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          city_area: cityArea,
          gender,
          bio,
          avatar_url: avatarUrl,
          profile_photos: profilePhotos,
          interests: parsedInterests,
        }),
      });
      await refreshUser();
      setStep(4);
    } catch (err: any) {
      setError(err.message || "Failed to save profile step.");
    } finally {
      setLoading(false);
    }
  };

  const finishOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          city_area: cityArea,
          gender,
          bio,
          avatar_url: avatarUrl,
          profile_photos: profilePhotos,
          interests: parsedInterests,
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
      setStep(5);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const stepsMeta = [
    { num: 1, label: "Mobile / Email OTP", icon: Smartphone },
    { num: 2, label: "18+ Identity & Selfie", icon: ShieldCheck },
    { num: 3, label: "Profile", icon: User },
    { num: 4, label: "Nightlife Vibe", icon: Music },
    { num: 5, label: "Enter Discover", icon: Compass },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      <div className="nc-card-elevated p-5 sm:p-8">
        <Badge variant="violet" icon="sparkles">NIGHT GO Onboarding · Free To Browse</Badge>
        <h1 className="mt-3 text-2xl font-extrabold text-white">Complete Your Verified Profile</h1>
        <p className="mt-1 text-xs text-[#A6A3AF]">
          Set up your verification and nightlife preferences for accurate AI group matching. The one-time ₹99 fee is only required when you join or host a group.
        </p>

        {/* Progress Stepper */}
        <div className="mt-5 grid grid-cols-5 gap-2">
          {stepsMeta.map((s) => {
            const Icon = s.icon;
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition ${
                  active
                    ? "border-[#A855F7] bg-[#A855F7]/20 text-white"
                    : done
                    ? "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]"
                    : "border-white/10 bg-[#111017] text-[#A6A3AF]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="mt-1 hidden text-[10px] font-semibold sm:block">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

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
        onSelectItem={(key) => setStep(key === "nightlife_preferences" ? 4 : 3)}
      />

      {step === 1 && (
        <form onSubmit={verifyOtp} className="nc-card space-y-4 p-6">
          <h2 className="text-lg font-bold text-white">Step 1: Mobile / Email OTP Verification</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOtpChannel("email")}
              className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                otpChannel === "email" ? "border-[#A855F7] bg-[#A855F7]/20 text-white" : "border-white/10 text-[#A6A3AF]"
              }`}
            >
              Email ({user?.email})
            </button>
            <button
              type="button"
              onClick={() => setOtpChannel("sms")}
              className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                otpChannel === "sms" ? "border-[#A855F7] bg-[#A855F7]/20 text-white" : "border-white/10 text-[#A6A3AF]"
              }`}
            >
              +91 Mobile ({user?.phone})
            </button>
          </div>
          <button type="button" onClick={sendOtp} disabled={loading} className="nc-btn-secondary w-full text-xs">
            Send / Resend 6-Digit OTP
          </button>
          {msg && (
            <div className="rounded-xl border border-[#A855F7]/30 bg-[#111017] p-3 text-xs text-[#C084FC]">
              <div>{msg}</div>
              {devPreview && <div className="mt-1 font-mono font-bold text-[#22C55E]">Dev Preview: {devPreview}</div>}
            </div>
          )}
          <input
            required
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            placeholder="Enter 6-digit OTP"
            className="nc-input text-center font-mono tracking-widest"
          />
          <div className="flex justify-between">
            <button type="button" onClick={() => setStep(2)} className="text-xs text-[#A6A3AF] hover:text-white">
              Skip for now
            </button>
            <button type="submit" disabled={loading} className="nc-btn-primary">
              Verify &amp; Next <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className="nc-card space-y-4 p-6">
          <h2 className="text-lg font-bold text-white">Step 2: 18+ Age, Document &amp; Face Verification</h2>
          <p className="text-xs text-[#A6A3AF]">
            Upload Aadhaar, PAN, Driving Licence, or Passport along with your live face selfie. Files are stored securely in the database and reviewed by our team at nightgo.info@gmail.com—never exposed to other members or venues.
          </p>
          <KycVerificationForm
            submitLabel="Submit Docs & Face Verification →"
            onSuccess={(res) => {
              if (res?.verification?.status === "approved") setStep(3);
              else navigate("/verification-status");
            }}
          />
          <div className="flex justify-end">
            <button type="button" onClick={() => setStep(3)} className="text-xs text-[#A6A3AF] hover:text-white">
              Skip for now
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <form onSubmit={saveProfileStep} className="nc-card space-y-5 p-6">
          <h2 className="text-lg font-bold text-white">Step 3: Create Your Social Profile &amp; Add Photos</h2>
          <ProfilePhotoGallery
            photos={profilePhotos}
            avatarUrl={avatarUrl}
            onChange={(nextPhotos, nextAvatar) => {
              setProfilePhotos(nextPhotos);
              if (nextAvatar !== undefined) setAvatarUrl(nextAvatar);
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Preferred Delhi NCR Area (+20%)</label>
              <select value={cityArea} onChange={(e) => setCityArea(e.target.value)} className="nc-input">
                <option value="">Select your Delhi NCR area...</option>
                {DELHI_NCR_AREAS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Gender (Voluntary, used for women-only/men-only filters)</label>
              <select value={gender} onChange={(e) => setGender(e.target.value)} className="nc-input">
                <option value="">Prefer not to specify</option>
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Non-binary">Non-binary</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#A6A3AF]">Short Bio (+20% · min 10 chars)</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Just moved to Delhi NCR for work/college—looking for verified groups for weekends!"
              className="nc-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#A6A3AF]">Social Activities &amp; Interests (+15% · comma-separated, e.g. Clubbing, Dinner, Concerts)</label>
            <input
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Clubbing, Dinner, Rooftops, Live Music"
              className="nc-input"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={loading} className="nc-btn-primary">
              {loading ? "Saving..." : "Next: Nightlife Preferences"} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {step === 4 && (
        <form onSubmit={finishOnboarding} className="nc-card space-y-5 p-6">
          <h2 className="text-lg font-bold text-white">Step 4: Nightlife &amp; Music Preferences</h2>
          <div>
            <label className="mb-2 block text-xs font-semibold text-[#A6A3AF]">Music Genres</label>
            <div className="flex flex-wrap gap-2">
              {MUSIC_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleItem(musicGenres, setMusicGenres, m)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    musicGenres.includes(m)
                      ? "border-[#A855F7] bg-[#A855F7]/20 text-white"
                      : "border-white/10 bg-[#111017] text-[#A6A3AF]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-[#A6A3AF]">Preferred Venue Types</label>
            <div className="flex flex-wrap gap-2">
              {VENUE_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => toggleItem(venueTypes, setVenueTypes, v)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    venueTypes.includes(v)
                      ? "border-[#EC4899] bg-[#EC4899]/20 text-white"
                      : "border-white/10 bg-[#111017] text-[#A6A3AF]"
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
              <input
                type="number"
                min={500}
                max={15000}
                step={250}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="nc-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#A6A3AF]">Preferred Group Size</label>
              <select value={groupSize} onChange={(e) => setGroupSize(e.target.value)} className="nc-input">
                <option value="2-4">Cozy (2–4 members)</option>
                <option value="5-8">Balanced (5–8 members)</option>
                <option value="8-10">Large / Milestone (8–10+)</option>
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
              <label className="mb-1 block text-xs text-[#A6A3AF]">Typical Availability</label>
              <select value={availability} onChange={(e) => setAvailability(e.target.value)} className="nc-input">
                <option value="Tonight">Tonight</option>
                <option value="Tomorrow">Tomorrow</option>
                <option value="Weekend">Weekends (Fri–Sun)</option>
                <option value="Flexible">Flexible</option>
              </select>
            </div>
          </div>

          <button type="submit" disabled={loading} className="nc-btn-primary w-full">
            {loading ? "Saving Preferences..." : "Save Preferences & Finish"}
          </button>
        </form>
      )}

      {step === 5 && (
        <div className="nc-card-elevated space-y-4 p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#22C55E]" />
          <h2 className="text-2xl font-extrabold text-white">You&apos;re Ready for NIGHT GO!</h2>
          <p className="mx-auto max-w-md text-sm text-[#A6A3AF]">
            Your AI matching profile is live. Browse Delhi NCR plans, venues, and offers free—pay the ₹99 pass only when you join or host your first group.
          </p>
          <button
            onClick={() =>
              navigate(user?.verification_status === "approved" ? "/home" : "/verification-status")
            }
            className="nc-btn-primary px-8 py-3"
          >
            <Sparkles className="h-4 w-4" />
            {user?.verification_status === "approved"
              ? "Enter Discover Dashboard"
              : "View Verification Status (3–4 Hours)"}
          </button>
        </div>
      )}
    </div>
  );
};
