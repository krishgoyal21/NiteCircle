import React, { useState } from "react";
import { UserCheck, Shield, Trash2 } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { ActionModal } from "../components/MotionPrimitives";

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [bio, setBio] = useState(user?.bio || "");
  const [cityArea, setCityArea] = useState(user?.city_area || "");
  const [interestsText, setInterestsText] = useState((user?.interests || []).join(", "));
  const [showArea, setShowArea] = useState(user?.privacy_settings?.show_city_area ?? true);
  const [showInterests, setShowInterests] = useState(user?.privacy_settings?.show_interests ?? true);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback("");
    setError("");
    try {
      await apiRequest("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          bio,
          city_area: cityArea,
          interests: interestsText.split(",").map((s) => s.trim()).filter(Boolean),
          privacy_settings: {
            show_city_area: showArea,
            show_interests: showInterests,
          },
        }),
      });
      await refreshUser();
      setFeedback("Profile & privacy preferences updated.");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const requestDeletion = () => {
    setDeleteOpen(true);
  };

  const confirmDeletion = async (reason: string) => {
    await apiRequest("/auth/account/delete-request", {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    await refreshUser();
    setFeedback("Account deletion request submitted to compliance & support.");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="nc-card-elevated flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-lg font-extrabold text-white">
            {user?.full_name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">{user?.full_name}</h1>
            <div className="text-xs text-slate-400">
              {user?.email} · {user?.phone}
            </div>
            <div className="mt-1.5 flex gap-2">
              <Badge variant={user?.is_eligible_member ? "verified" : "pending"} icon="shield">
                {user?.verification_badge}
              </Badge>
              <Badge variant="neutral">Status: {user?.account_status}</Badge>
            </div>
          </div>
        </div>
        <UserCheck className="h-6 w-6 text-violet-400" />
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={saveProfile} className="nc-card space-y-4 p-6">
        <h2 className="text-base font-bold text-white">Profile & Privacy Settings</h2>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Delhi NCR City Area</label>
          <input value={cityArea} onChange={(e) => setCityArea(e.target.value)} className="nc-input" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Bio</label>
          <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="nc-input" />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Interests (comma-separated)</label>
          <input
            value={interestsText}
            onChange={(e) => setInterestsText(e.target.value)}
            className="nc-input"
          />
        </div>

        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#080C1A] p-4 text-xs text-slate-300">
          <div className="flex items-center gap-2 font-bold text-white">
            <Shield className="h-4 w-4 text-violet-400" /> Privacy Controls
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={showArea} onChange={(e) => setShowArea(e.target.checked)} />
            Show my neighborhood area on public plans
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showInterests}
              onChange={(e) => setShowInterests(e.target.checked)}
            />
            Show my interests to verified group members
          </label>
        </div>

        <button type="submit" className="nc-btn-primary">
          Save Changes
        </button>
      </form>

      <div className="nc-card flex flex-wrap items-center justify-between gap-4 border-rose-500/30 p-6">
        <div>
          <h3 className="text-sm font-bold text-rose-200">Account Deletion Request</h3>
          <p className="mt-1 text-xs text-slate-400">
            Submit a formal deletion request. Financial ledger audit records remain anonymized as
            required by law.
          </p>
        </div>
        <button onClick={requestDeletion} className="nc-btn-secondary border-rose-500/40 text-xs text-rose-300">
          <Trash2 className="h-3.5 w-3.5" /> Request Account Deletion
        </button>
      </div>

      <ActionModal
        open={deleteOpen}
        title="Request Account Deletion"
        description="Please share a brief reason. Anonymized reward ledger audit records remain retained as required by law."
        placeholder="Reason for leaving NiteCircle..."
        confirmLabel="Submit Deletion Request"
        danger
        onClose={() => setDeleteOpen(false)}
        onConfirm={confirmDeletion}
      />
    </div>
  );
};
