import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ShieldCheck, MapPin, Music, Sparkles, Flag, Ban, Lock } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { ActionModal } from "../components/MotionPrimitives";
import { ProfilePhotoGallery } from "../components/ProfilePhotoGallery";

export const MemberProfilePage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    apiRequest<any>(`/auth/users/${id}`)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleBlock = async () => {
    try {
      await apiRequest("/safety/block", {
        method: "POST",
        body: JSON.stringify({ user_id: Number(id) }),
      });
      setFeedback("User blocked. Their groups and messages are now hidden from you.");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleReport = async (reason: string) => {
    try {
      await apiRequest("/safety/report", {
        method: "POST",
        body: JSON.stringify({
          target_type: "user",
          target_id: Number(id),
          target_user_id: Number(id),
          reason,
        }),
      });
      setFeedback("Report submitted to Platform Safety & Moderation.");
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-[#A6A3AF]">Loading profile...</div>;
  if (error || !data?.member) {
    return (
      <div className="nc-card mx-auto max-w-lg p-8 text-center">
        <p className="text-sm text-rose-300">{error || "Member profile unavailable."}</p>
        <Link to="/home" className="nc-btn-primary mt-4">Back to Discover</Link>
      </div>
    );
  }

  const { member, match, hosted_groups, joined_groups } = data;
  const prefs = member.nightlife_preferences || {};

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {feedback && (
        <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3 text-xs text-white">
          {feedback}
        </div>
      )}

      <div className="nc-card-elevated p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {member.avatar_url ? (
              <img
                src={member.avatar_url}
                alt={member.full_name}
                className="h-16 w-16 shrink-0 rounded-2xl border border-[#A855F7]/40 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#A855F7] to-[#EC4899] text-xl font-extrabold text-white">
                {member.full_name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-white">{member.full_name}</h1>
                {member.age && <span className="text-sm text-[#A6A3AF]">· {member.age} yrs</span>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#A6A3AF]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#EC4899]" /> {member.city_area}
                </span>
                <Badge variant={member.is_verified ? "verified" : "pending"} icon="shield">
                  {member.verification_badge}
                </Badge>
              </div>
            </div>
          </div>

          {user && user.id !== member.id && (
            <div className="flex gap-2">
              <button onClick={() => setReportOpen(true)} className="nc-btn-secondary py-1.5 text-xs text-[#F59E0B]">
                <Flag className="h-3.5 w-3.5" /> Report
              </button>
              <button onClick={handleBlock} className="nc-btn-secondary py-1.5 text-xs text-rose-300">
                <Ban className="h-3.5 w-3.5" /> Block
              </button>
            </div>
          )}
        </div>

        <p className="mt-5 text-sm leading-relaxed text-[#A6A3AF]">
          {member.bio || "Verified NIGHT GO community member exploring Delhi NCR nightlife."}
        </p>

        {(member.profile_photos || []).length > 0 && (
          <div className="mt-5">
            <ProfilePhotoGallery
              photos={member.profile_photos || []}
              avatarUrl={member.avatar_url}
              readOnly
            />
          </div>
        )}

        {match && (
          <div className="mt-5 rounded-xl border border-[#A855F7]/30 bg-[#A855F7]/10 p-4 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#C084FC]">
              <Sparkles className="h-4 w-4 text-[#EC4899]" /> {match.explanation}
            </div>
            <p className="mt-1 text-[11px] text-[#A6A3AF]">
              Reflects social &amp; music interest compatibility only—not a trust or safety guarantee.
            </p>
          </div>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#111017] p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Music className="h-3.5 w-3.5 text-[#C084FC]" /> Music &amp; Nightlife Interests
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {(member.interests || []).map((i: string) => (
                <Badge key={i} variant="violet">{i}</Badge>
              ))}
              {(prefs.music_genres || []).map((m: string) => (
                <Badge key={m} variant="pink">{m}</Badge>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#111017] p-4 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" /> Preferences &amp; Privacy
            </div>
            <div className="mt-2 space-y-1 text-[#A6A3AF]">
              <div>Preferred Venues: {(prefs.venue_types || ["Clubs", "Lounges"]).join(", ")}</div>
              <div>Group Size: {prefs.preferred_group_size || "5-8"} · Budget: ~₹{prefs.budget_per_night_inr || 2000}</div>
              <div className="inline-flex items-center gap-1 pt-1 text-[11px] text-[#22C55E]">
                <Lock className="h-3 w-3" /> Phone numbers &amp; government IDs are never disclosed.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hosted & Joined Groups */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="nc-card p-5">
          <h2 className="text-base font-bold text-white">Hosted Groups ({hosted_groups?.length || 0})</h2>
          <div className="mt-3 space-y-2.5">
            {(hosted_groups || []).length === 0 ? (
              <p className="text-xs text-[#A6A3AF]">No public hosted groups yet.</p>
            ) : (
              hosted_groups.map((g: any) => (
                <Link key={g.id} to={`/plans/${g.id}`} className="block rounded-xl border border-white/10 bg-[#111017] p-3 text-xs hover:border-[#A855F7]/40">
                  <div className="font-bold text-white">{g.title}</div>
                  <div className="mt-0.5 text-[#A6A3AF]">{g.event_date} · {g.meeting_area}</div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="nc-card p-5">
          <h2 className="text-base font-bold text-white">Joined Groups ({joined_groups?.length || 0})</h2>
          <div className="mt-3 space-y-2.5">
            {(joined_groups || []).length === 0 ? (
              <p className="text-xs text-[#A6A3AF]">No visible joined groups.</p>
            ) : (
              joined_groups.map((g: any) => (
                <Link key={g.id} to={`/plans/${g.id}`} className="block rounded-xl border border-white/10 bg-[#111017] p-3 text-xs hover:border-[#A855F7]/40">
                  <div className="font-bold text-white">{g.title}</div>
                  <div className="mt-0.5 text-[#A6A3AF]">{g.event_date} · {g.meeting_area}</div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      <ActionModal
        open={reportOpen}
        title="Report Member Profile"
        description="Submit a confidential safety report for moderation review."
        placeholder="Reason for reporting..."
        confirmLabel="Submit Report"
        danger
        onClose={() => setReportOpen(false)}
        onConfirm={handleReport}
      />
    </div>
  );
};
