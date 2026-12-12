import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, Award, Music, ShieldCheck } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Venue } from "../types";
import { compressImageToDataUrl } from "../utils/imageUpload";
import { ActivationGateModal } from "../components/ActivationGateModal";

const GROUP_CATEGORIES = [
  "Club Night",
  "Pub Night",
  "Lounge Meetup",
  "Rooftop Party",
  "Live Music",
  "Other Social Meetup",
];

const NCR_LOCATIONS = [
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

const MUSIC_GENRES = ["Bollywood", "EDM", "Punjabi", "Hip-hop", "Techno", "Live music"];

export const CreatePlanPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const today = new Date().toISOString().split("T")[0];
  const [gateOpen, setGateOpen] = useState(false);
  const [venues, setVenues] = useState<Venue[]>([]);

  const [form, setForm] = useState({
    title: "",
    activity_type: "Club Night",
    description: "",
    event_date: today,
    start_time: "21:00",
    meeting_area: "Hauz Khas, New Delhi",
    venue_id: "",
    budget_per_person_inr: 2000,
    desired_capacity: 8,
    joining_method: "host_approval",
    access_preference: "mixed",
    visibility: "public",
    cover_image_url: "",
    music_preferences: ["Bollywood", "EDM"] as string[],
    group_rules: "18+ verified community only. Be respectful, arrive on time, and confirm attendance in chat.",
    vibe: "Friendly & Social",
    interests_text: "Rooftops, Music, Conversations",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest<{ venues: Venue[] }>("/venues")
      .then((res) => setVenues(res.venues || []))
      .catch(() => {});
  }, []);

  const toggleMusic = (genre: string) => {
    setForm((prev) => ({
      ...prev,
      music_preferences: prev.music_preferences.includes(genre)
        ? prev.music_preferences.filter((g) => g !== genre)
        : [...prev.music_preferences, genre],
    }));
  };

  const submitPlan = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ plan: any }>("/plans", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          activity_type: form.activity_type,
          description: form.description,
          event_date: form.event_date,
          start_time: form.start_time,
          meeting_area: form.meeting_area,
          venue_id: form.venue_id ? Number(form.venue_id) : null,
          budget_per_person_inr: Number(form.budget_per_person_inr),
          desired_capacity: Number(form.desired_capacity),
          joining_method: form.joining_method,
          access_preference: form.access_preference,
          visibility: form.visibility,
          cover_image_url: form.cover_image_url,
          music_preferences: form.music_preferences,
          group_rules: form.group_rules,
          member_preferences: {
            vibe: form.vibe,
            interests: form.interests_text
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          },
        }),
      });
      navigate(`/plans/${res.plan.id}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || (!user.is_eligible_member && user.role !== "admin")) {
      setGateOpen(true);
      return;
    }
    await submitPlan();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Create a Group Plan</h1>
        <p className="mt-1 text-sm text-[#A6A3AF]">
          Define category, music vibe, budget, access settings, and capacity. Group chat &amp; AI matching activate automatically.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="nc-card flex items-start gap-3 p-4 text-xs">
          <Users className="h-5 w-5 shrink-0 text-[#C084FC]" />
          <div>
            <div className="font-bold text-white">Capacity Includes Host</div>
            <div className="mt-0.5 text-[#A6A3AF]">
              A capacity of 10 includes you as the host. Groups of 2–9 operate seamlessly without needing 10.
            </div>
          </div>
        </div>
        <div className="nc-card flex items-start gap-3 p-4 text-xs">
          <Award className="h-5 w-5 shrink-0 text-[#22C55E]" />
          <div>
            <div className="font-bold text-white">10-Member ₹29.70 Milestone</div>
            <div className="mt-0.5 text-[#A6A3AF]">
              Setting capacity to 10+ lets first-time verified members earn ₹29.70 Shared Wallet credit.
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="nc-card-elevated space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">Group Name</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Friday Cyber Hub Rooftop & EDM Mixer"
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">Group Category</label>
            <select
              value={form.activity_type}
              onChange={(e) => setForm({ ...form, activity_type: e.target.value })}
              className="nc-input"
            >
              {GROUP_CATEGORIES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">
              Preferred Location (Delhi NCR)
            </label>
            <select
              value={form.meeting_area}
              onChange={(e) => setForm({ ...form, meeting_area: e.target.value })}
              className="nc-input"
            >
              {NCR_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">Date</label>
            <input
              type="date"
              required
              value={form.event_date}
              onChange={(e) => setForm({ ...form, event_date: e.target.value })}
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">Time</label>
            <input
              type="time"
              required
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">
              Specific Venue (Optional)
            </label>
            <select
              value={form.venue_id}
              onChange={(e) => setForm({ ...form, venue_id: e.target.value })}
              className="nc-input"
            >
              <option value="">Decide via Group Poll later</option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.area})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">
              Budget Per Person (₹)
            </label>
            <input
              type="number"
              min={500}
              max={20000}
              step={100}
              required
              value={form.budget_per_person_inr}
              onChange={(e) =>
                setForm({ ...form, budget_per_person_inr: Number(e.target.value) })
              }
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">
              Maximum Group Capacity (2–25, includes host)
            </label>
            <input
              type="number"
              min={2}
              max={25}
              required
              value={form.desired_capacity}
              onChange={(e) => setForm({ ...form, desired_capacity: Number(e.target.value) })}
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">
              Group Access Preference
            </label>
            <select
              value={form.access_preference}
              onChange={(e) => setForm({ ...form, access_preference: e.target.value })}
              className="nc-input"
            >
              <option value="mixed">Mixed Group (Everyone Welcome)</option>
              <option value="women_only">Women-Only Group</option>
              <option value="men_only">Men-Only Group</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">Membership Mode</label>
            <select
              value={form.joining_method}
              onChange={(e) => setForm({ ...form, joining_method: e.target.value })}
              className="nc-input"
            >
              <option value="host_approval">Host approval mandatory (Recommended)</option>
              <option value="open">Open joining (Instant verified entry)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">Group Visibility</label>
            <select
              value={form.visibility}
              onChange={(e) => setForm({ ...form, visibility: e.target.value })}
              className="nc-input"
            >
              <option value="public">Public / Discoverable</option>
              <option value="verified_only">Verified Members Discoverable</option>
              <option value="private">Private / Invitation Link Only</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#A6A3AF]">
              <Music className="h-3.5 w-3.5 text-[#C084FC]" /> Music Preferences
            </label>
            <div className="flex flex-wrap gap-2">
              {MUSIC_GENRES.map((genre) => {
                const active = form.music_preferences.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleMusic(genre)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-[#A855F7] bg-[#A855F7]/20 text-white"
                        : "border-white/10 bg-[#111017] text-[#A6A3AF] hover:border-white/25"
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">
              Group Description
            </label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the plan timing, meeting spot, and vibe so matched members know what to expect..."
              className="nc-input"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#A6A3AF]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" /> Group Rules
            </label>
            <textarea
              rows={2}
              value={form.group_rules}
              onChange={(e) => setForm({ ...form, group_rules: e.target.value })}
              placeholder="House rules for safety, split bills, dress code..."
              className="nc-input"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#A6A3AF]">
              Group Cover Photograph (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="nc-btn-secondary cursor-pointer py-2 text-xs">
                Upload Group Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const compressed = await compressImageToDataUrl(file, 900, 0.78);
                      setForm({ ...form, cover_image_url: compressed });
                    } catch (err: any) {
                      setError(err.message);
                    }
                  }}
                />
              </label>
              <input
                value={form.cover_image_url}
                onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })}
                placeholder="Or paste an image URL..."
                className="nc-input flex-1 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
          <button type="submit" disabled={loading} className="nc-btn-primary px-6 py-2.5">
            {loading ? "Creating Group..." : "Publish Group & Enable AI Matching"}
          </button>
        </div>
      </form>

      <ActivationGateModal
        open={gateOpen}
        onClose={() => setGateOpen(false)}
        actionLabel="create and host a group"
        onActivated={submitPlan}
      />
    </div>
  );
};
