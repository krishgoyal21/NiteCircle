import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  MapPin,
  Clock,
  Phone,
  ExternalLink,
  QrCode,
  Tag,
  AlertCircle,
  Bookmark,
  Star,
  Calendar,
  Music,
  ShieldCheck,
} from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { Venue } from "../types";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";

export const VenueDetailPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const cachedVenue = getCachedData(`/venues/${id}`)?.venue || null;
  const [venue, setVenue] = useState<Venue | null>(cachedVenue);
  const [myGroups, setMyGroups] = useState<any[]>([]);
  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    cachedVenue?.active_offers?.[0] ? String(cachedVenue.active_offers[0].id) : ""
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [visitCode, setVisitCode] = useState<any>(null);
  const [isSaved, setIsSaved] = useState<boolean>(!!cachedVenue?.is_saved);

  // Table reservation form
  const [resForm, setResForm] = useState({
    reservation_date: new Date().toISOString().split("T")[0],
    reservation_time: "21:00",
    party_size: 6,
    plan_id: "",
    special_notes: "",
  });
  const [resFeedback, setResFeedback] = useState("");

  // Review form
  const [revForm, setRevForm] = useState({ rating: 5, title: "", comment: "" });
  const [revFeedback, setRevFeedback] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!cachedVenue);

  const loadVenue = async () => {
    try {
      const res = await apiRequest<{ venue: Venue }>(`/venues/${id}`);
      setVenue(res.venue);
      setIsSaved(!!res.venue.is_saved);
      if (res.venue.active_offers?.[0] && !selectedOfferId) {
        setSelectedOfferId(String(res.venue.active_offers[0].id));
      }
    } catch (err: any) {
      setError(err.message || "Failed to load venue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVenue();
    if (user) {
      apiRequest<{ groups: any[] }>("/plans/my-groups")
        .then((res) => setMyGroups(res.groups || []))
        .catch(() => {});
    }
  }, [id, user]);

  const toggleSave = async () => {
    if (!user) return;
    const res = await apiRequest<{ saved: boolean }>(`/venues/${id}/save`, { method: "POST" });
    setIsSaved(res.saved);
  };

  const generateCode = async () => {
    setError("");
    try {
      const res = await apiRequest<{ visit: any }>(`/venues/${id}/redeem-code`, {
        method: "POST",
        body: JSON.stringify({
          offer_id: selectedOfferId ? Number(selectedOfferId) : null,
          plan_id: selectedPlanId ? Number(selectedPlanId) : null,
        }),
      });
      setVisitCode(res.visit);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const submitReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResFeedback("");
    try {
      const res = await apiRequest<{ reservation: any }>(`/venues/${id}/reserve`, {
        method: "POST",
        body: JSON.stringify({
          ...resForm,
          party_size: Number(resForm.party_size),
          plan_id: resForm.plan_id ? Number(resForm.plan_id) : null,
        }),
      });
      setResFeedback(
        `Reservation request ${res.reservation.reservation_uid} sent! Status: ${res.reservation.status}.`
      );
      setResForm({ ...resForm, special_notes: "" });
    } catch (err: any) {
      setError(err.message);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setRevFeedback("");
    try {
      const res = await apiRequest<{ venue: Venue }>(`/venues/${id}/reviews`, {
        method: "POST",
        body: JSON.stringify(revForm),
      });
      setVenue(res.venue);
      setRevForm({ rating: 5, title: "", comment: "" });
      setRevFeedback("Review published!");
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-[#A6A3AF]">Loading venue...</div>;
  if (!venue) return <div className="py-12 text-center text-sm text-rose-300">Venue not found.</div>;

  const isPartner = venue.partner_status === "verified_partner";

  return (
    <div className="space-y-6">
      <div className="nc-card-elevated overflow-hidden">
        <div className="relative h-60 w-full bg-gradient-to-br from-[#191620] via-[#111017] to-[#09090D]">
          {venue.gallery_urls?.[0] && (
            <img
              src={venue.gallery_urls[0]}
              alt={venue.name}
              className="h-full w-full object-cover opacity-80"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/30 to-transparent" />
          <div className="absolute right-5 top-5">
            {user && (
              <button
                onClick={toggleSave}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isSaved
                    ? "border-[#EC4899] bg-[#EC4899]/20 text-white"
                    : "border-white/20 bg-[#09090D]/70 text-[#A6A3AF] hover:text-white"
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {isSaved ? "Saved Venue" : "Save Place"}
              </button>
            )}
          </div>
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="violet">{venue.category || "Lounge"}</Badge>
                {isPartner ? (
                  <Badge variant="partner" icon="partner">
                    Verified Partner Venue
                  </Badge>
                ) : (
                  <Badge variant="neutral">General Venue Information</Badge>
                )}
                <Badge variant={venue.hours_verified ? "verified" : "pending"}>
                  {venue.hours_verified ? "Operating Hours Verified" : "Unverified Public Hours"}
                </Badge>
              </div>
              <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">{venue.name}</h1>
            </div>
            <div className="text-right">
              <div className="text-sm font-bold text-white">{venue.price_band}</div>
              {venue.avg_rating && (
                <div className="inline-flex items-center gap-1 text-xs text-[#F59E0B]">
                  <Star className="h-3.5 w-3.5 fill-current" /> {venue.avg_rating} ({venue.review_count})
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          <p className="text-sm leading-relaxed text-[#A6A3AF]">{venue.description}</p>

          <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-[#111017] p-3.5">
              <div className="flex items-center gap-1.5 text-[#A6A3AF]">
                <MapPin className="h-3.5 w-3.5 text-[#A855F7]" /> Address &amp; Map
              </div>
              <div className="mt-1 font-semibold text-white">{venue.address}</div>
              {venue.map_url && (
                <a
                  href={venue.map_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-[#C084FC] hover:underline"
                >
                  Open in Maps <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#111017] p-3.5">
              <div className="flex items-center gap-1.5 text-[#A6A3AF]">
                <Clock className="h-3.5 w-3.5 text-[#C084FC]" /> Opening Hours
              </div>
              <div className="mt-1 font-semibold text-white">
                {Object.entries(venue.operating_hours || {})
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(" · ")}
              </div>
              <div className="mt-1 text-[#A6A3AF]">Last entry: {venue.last_entry_time || "See venue"}</div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#111017] p-3.5">
              <div className="flex items-center gap-1.5 text-[#A6A3AF]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" /> Entry, Age &amp; Dress Code
              </div>
              <div className="mt-1 font-semibold text-white">{venue.entry_cover_info}</div>
              <div className="mt-1 text-[#A6A3AF]">
                Age: {venue.age_restriction || "21+"} · Dress: {venue.dress_code || "Smart Casual"}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#111017] p-3.5">
              <div className="flex items-center gap-1.5 text-[#A6A3AF]">
                <Music className="h-3.5 w-3.5 text-[#EC4899]" /> Music &amp; Contact
              </div>
              <div className="mt-1 font-semibold text-white">
                {(venue.music_genres || venue.ambience_tags || []).join(", ")}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-[#A6A3AF]">
                <Phone className="h-3 w-3" /> {venue.contact_phone || "No direct phone"}
              </div>
            </div>
          </div>

          {/* Interactive Map Embed */}
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111017]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <MapPin className="h-3.5 w-3.5 text-[#A855F7]" /> Venue Map Location · {venue.area}
              </span>
              {venue.map_url && (
                <a
                  href={venue.map_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C084FC] hover:underline"
                >
                  Open Full Map <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <iframe
              title={`${venue.name} Map`}
              loading="lazy"
              className="h-56 w-full border-0 grayscale-[25%] invert-[92%] hue-rotate-180"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(
                venue.map_lat && venue.map_lng
                  ? `${venue.map_lat},${venue.map_lng}`
                  : `${venue.name}, ${venue.address}`
              )}&z=15&output=embed`}
            />
          </div>
        </div>
      </div>

      {/* Partner Offers, QR Code & Table Reservation */}
      {isPartner ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="nc-card space-y-4 p-6">
              <h2 className="text-lg font-bold text-white">Verified Partner Offers</h2>
              {venue.active_offers.length === 0 ? (
                <p className="text-xs text-[#A6A3AF]">No active offers published right now.</p>
              ) : (
                venue.active_offers.map((offer) => (
                  <div
                    key={offer.id}
                    className="space-y-2 rounded-xl border border-[#A855F7]/30 bg-[#111017] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-white">
                        <Tag className="h-4 w-4 text-[#EC4899]" /> {offer.title}
                      </div>
                      <Badge variant="partner">Min Group: {offer.min_group_size}+</Badge>
                    </div>
                    <p className="text-xs text-[#A6A3AF]">{offer.description}</p>
                    <div className="grid gap-2 text-[11px] text-[#A6A3AF] sm:grid-cols-2">
                      <div>Min Spend: ₹{offer.min_spend_inr.toLocaleString()}</div>
                      <div>Validity: {offer.valid_from} to {offer.valid_until}</div>
                      <div>
                        Blackout Dates:{" "}
                        {offer.blackout_dates?.length ? offer.blackout_dates.join(", ") : "None listed"}
                      </div>
                      <div>Exclusions: {offer.exclusions}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Request Group Table Reservation */}
            {user && (
              <form onSubmit={submitReservation} className="nc-card space-y-4 p-6">
                <div className="flex items-center gap-2 text-base font-bold text-white">
                  <Calendar className="h-4 w-4 text-[#C084FC]" /> Request Group Table Reservation
                </div>
                {resFeedback && (
                  <div className="rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/15 p-3 text-xs text-white">
                    {resFeedback}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    type="date"
                    required
                    value={resForm.reservation_date}
                    onChange={(e) => setResForm({ ...resForm, reservation_date: e.target.value })}
                    className="nc-input text-xs"
                  />
                  <input
                    type="time"
                    required
                    value={resForm.reservation_time}
                    onChange={(e) => setResForm({ ...resForm, reservation_time: e.target.value })}
                    className="nc-input text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={resForm.party_size}
                    onChange={(e) => setResForm({ ...resForm, party_size: Number(e.target.value) })}
                    className="nc-input text-xs"
                    placeholder="Party Size"
                  />
                  <select
                    value={resForm.plan_id}
                    onChange={(e) => setResForm({ ...resForm, plan_id: e.target.value })}
                    className="nc-input text-xs"
                  >
                    <option value="">Personal / Direct</option>
                    {myGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.title}</option>
                    ))}
                  </select>
                </div>
                <input
                  value={resForm.special_notes}
                  onChange={(e) => setResForm({ ...resForm, special_notes: e.target.value })}
                  placeholder="Table area preference or group notes..."
                  className="nc-input text-xs"
                />
                <button type="submit" className="nc-btn-secondary text-xs">
                  Send Table Request to Partner
                </button>
              </form>
            )}
          </div>

          <div className="nc-card space-y-4 p-6">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <QrCode className="h-4 w-4 text-[#A855F7]" /> Generate Attribution Pass
            </div>
            <p className="text-xs text-[#A6A3AF]">
              Present this QR or redemption code at the venue so the partner can verify eligibility and attribute completed bills.
            </p>
            {error && <div className="text-xs text-rose-300">{error}</div>}
            {!user ? (
              <Link to="/login" className="nc-btn-primary w-full text-xs">
                Sign In to Generate Code
              </Link>
            ) : (
              <>
                <select
                  value={selectedOfferId}
                  onChange={(e) => setSelectedOfferId(e.target.value)}
                  className="nc-input text-xs"
                >
                  <option value="">General Partner Visit (No specific offer)</option>
                  {venue.active_offers.map((o) => (
                    <option key={o.id} value={o.id}>{o.title}</option>
                  ))}
                </select>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="nc-input text-xs"
                >
                  <option value="">Direct Visit (No linked group)</option>
                  {myGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.current_member_count} members)
                    </option>
                  ))}
                </select>
                <button onClick={generateCode} className="nc-btn-primary w-full text-xs">
                  Generate QR &amp; Code
                </button>
              </>
            )}

            {visitCode && (
              <div className="space-y-3 rounded-xl border border-[#A855F7]/40 bg-[#111017] p-4 text-center">
                <div className="mx-auto inline-block rounded-xl bg-white p-2.5">
                  <QRCodeSVG value={visitCode.qr_payload} size={136} />
                </div>
                <div className="font-mono text-sm font-extrabold text-[#C084FC]">
                  {visitCode.redemption_code}
                </div>
                <div className="text-[11px] text-[#A6A3AF]">
                  Status: {visitCode.status} · Group Size: {visitCode.group_size_at_visit}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="nc-card flex items-start gap-3 p-5 text-xs text-[#A6A3AF]">
          <AlertCircle className="h-5 w-5 shrink-0 text-[#A6A3AF]" />
          <div>
            <strong className="text-white">General Venue Information:</strong> This venue is listed
            for discovery convenience and does not currently have an active Verified Partner Offer or
            QR attribution agreement with NIGHT GO.
          </div>
        </div>
      )}

      {/* Community Venue Reviews (Verified submissions only—no fabricated reviews) */}
      <div className="nc-card space-y-5 p-6">
        <div>
          <h2 className="text-lg font-bold text-white">
            Community Reviews ({venue.reviews?.length || 0})
          </h2>
          <p className="text-xs text-[#A6A3AF]">
            Reviews are submitted by real NIGHT GO accounts. We never fabricate venue ratings.
          </p>
        </div>

        {(venue.reviews || []).length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {venue.reviews!.map((r) => (
              <div key={r.id} className="rounded-xl border border-white/10 bg-[#111017] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{r.title}</span>
                  <span className="font-semibold text-[#F59E0B]">{"★".repeat(r.rating)}</span>
                </div>
                <p className="mt-1.5 text-[#A6A3AF]">{r.comment}</p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-[#A6A3AF]">
                  <span>{r.author_name}</span>
                  {r.visit_verified && <Badge variant="verified">Verified Visit</Badge>}
                </div>
              </div>
            ))}
          </div>
        )}

        {user && (
          <form onSubmit={submitReview} className="space-y-3 border-t border-white/10 pt-4">
            <div className="text-xs font-bold text-white">Write an Honest Review</div>
            {revFeedback && <div className="text-xs text-[#22C55E]">{revFeedback}</div>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <select
                value={revForm.rating}
                onChange={(e) => setRevForm({ ...revForm, rating: Number(e.target.value) })}
                className="nc-input text-xs"
              >
                <option value={5}>5 Stars — Outstanding</option>
                <option value={4}>4 Stars — Great Night</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Average</option>
                <option value={1}>1 Star — Poor</option>
              </select>
              <input
                required
                value={revForm.title}
                onChange={(e) => setRevForm({ ...revForm, title: e.target.value })}
                placeholder="Review headline..."
                className="nc-input text-xs sm:col-span-3"
              />
            </div>
            <textarea
              required
              rows={2}
              value={revForm.comment}
              onChange={(e) => setRevForm({ ...revForm, comment: e.target.value })}
              placeholder="Share music quality, crowd vibe, entry policy experience..."
              className="nc-input text-xs"
            />
            <button type="submit" className="nc-btn-primary py-2 text-xs">
              Publish Review
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
