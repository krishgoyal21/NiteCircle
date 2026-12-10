import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PlusCircle, Users, Award } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ActivationGateModal } from "../components/ActivationGateModal";

const ACTIVITY_TYPES = [
  "Night-out",
  "Clubbing",
  "Dinner",
  "Parties",
  "Night drives",
  "Concerts",
  "Events",
  "Casual meetups",
];

export const CreatePlanPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const today = new Date().toISOString().split("T")[0];
  const [gateOpen, setGateOpen] = useState(false);

  const [form, setForm] = useState({
    title: "",
    activity_type: "Night-out",
    description: "",
    event_date: today,
    start_time: "21:00",
    meeting_area: "Hauz Khas Village, New Delhi",
    desired_capacity: 8,
    joining_method: "open",
    visibility: "verified_only",
    vibe: "Warm & Conversational",
    interests_text: "Rooftops, Music, Conversations",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
          desired_capacity: Number(form.desired_capacity),
          joining_method: form.joining_method,
          visibility: form.visibility,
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
        <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Create a Social Plan</h1>
        <p className="mt-1 text-sm text-slate-400">
          Set your activity, capacity, and joining method. Group chat is provisioned automatically.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="nc-card flex items-start gap-3 p-4 text-xs">
          <Users className="h-5 w-5 shrink-0 text-blue-400" />
          <div>
            <div className="font-bold text-white">Flexible 2–9 Member Groups</div>
            <div className="mt-0.5 text-slate-400">
              Intimate groups of 2–9 operate normally even if they never reach 10 members.
            </div>
          </div>
        </div>
        <div className="nc-card flex items-start gap-3 p-4 text-xs">
          <Award className="h-5 w-5 shrink-0 text-violet-400" />
          <div>
            <div className="font-bold text-white">10-Member ₹29.70 Milestone</div>
            <div className="mt-0.5 text-slate-400">
              Setting capacity to 10+ allows eligible first-time members to earn ₹29.70 cashback.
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
            <label className="mb-1 block text-xs font-semibold text-slate-300">Plan Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Friday Rooftop Vinyl & Tapas Mixer"
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Activity Type</label>
            <select
              value={form.activity_type}
              onChange={(e) => setForm({ ...form, activity_type: e.target.value })}
              className="nc-input"
            >
              {ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Meeting Area (Delhi NCR)
            </label>
            <input
              required
              value={form.meeting_area}
              onChange={(e) => setForm({ ...form, meeting_area: e.target.value })}
              placeholder="Hauz Khas Village, CyberHub, CP..."
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Date</label>
            <input
              type="date"
              required
              value={form.event_date}
              onChange={(e) => setForm({ ...form, event_date: e.target.value })}
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Start Time</label>
            <input
              type="time"
              required
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
              className="nc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Desired Group Size (2–25)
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
            <label className="mb-1 block text-xs font-semibold text-slate-300">Joining Method</label>
            <select
              value={form.joining_method}
              onChange={(e) => setForm({ ...form, joining_method: e.target.value })}
              className="nc-input"
            >
              <option value="open">Open Joining (Instant Chat Access)</option>
              <option value="host_approval">Host Approval Required</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">Visibility</label>
            <select
              value={form.visibility}
              onChange={(e) => setForm({ ...form, visibility: e.target.value })}
              className="nc-input"
            >
              <option value="verified_only">Verified Members Only</option>
              <option value="public">Public Discovery Preview</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Member Preferences / Interests
            </label>
            <input
              value={form.interests_text}
              onChange={(e) => setForm({ ...form, interests_text: e.target.value })}
              placeholder="Comma-separated tags"
              className="nc-input"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-300">Description</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the plan, meeting point, vibe, and expectations..."
              className="nc-input"
            />
          </div>
        </div>

        <button type="submit" disabled={loading} className="nc-btn-primary nc-shimmer w-full py-3">
          <PlusCircle className="h-4 w-4" />
          {loading ? "Publishing Plan..." : "Publish Social Plan"}
        </button>
      </form>

      <ActivationGateModal
        open={gateOpen}
        actionLabel="Publish Social Plan"
        onClose={() => setGateOpen(false)}
        onActivated={submitPlan}
      />
    </div>
  );
};
