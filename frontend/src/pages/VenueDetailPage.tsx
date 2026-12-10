import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { MapPin, Clock, Phone, ExternalLink, QrCode, Tag, AlertCircle } from "lucide-react";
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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!cachedVenue);

  useEffect(() => {
    apiRequest<{ venue: Venue }>(`/venues/${id}`)
      .then((res) => {
        setVenue(res.venue);
        if (res.venue.active_offers?.[0]) {
          setSelectedOfferId(String(res.venue.active_offers[0].id));
        }
      })
      .finally(() => setLoading(false));

    if (user) {
      apiRequest<{ groups: any[] }>("/plans/my-groups")
        .then((res) => setMyGroups(res.groups || []))
        .catch(() => {});
    }
  }, [id, user]);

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

  if (loading) return <div className="py-12 text-center text-sm text-slate-400">Loading venue...</div>;
  if (!venue) return <div className="py-12 text-center text-sm text-rose-300">Venue not found.</div>;

  const isPartner = venue.partner_status === "verified_partner";

  return (
    <div className="space-y-6">
      <div className="nc-card-elevated overflow-hidden">
        <div className="relative h-56 w-full bg-gradient-to-br from-violet-950 via-slate-900 to-blue-950">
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
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1224] via-transparent to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap gap-2">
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
            <div className="text-sm font-bold text-slate-200">{venue.price_band}</div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm leading-relaxed text-slate-300">{venue.description}</p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <MapPin className="h-3.5 w-3.5 text-violet-400" /> Address
              </div>
              <div className="mt-1 font-semibold text-white">{venue.address}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Clock className="h-3.5 w-3.5 text-blue-400" /> Operating Hours & Last Entry
              </div>
              <div className="mt-1 font-semibold text-white">
                {Object.entries(venue.operating_hours || {})
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(" · ")}
              </div>
              <div className="mt-1 text-slate-400">Last entry: {venue.last_entry_time || "See venue"}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#080C1A] p-3.5">
              <div className="flex items-center gap-1.5 text-slate-400">
                <Phone className="h-3.5 w-3.5 text-emerald-400" /> Entry & Contact
              </div>
              <div className="mt-1 font-semibold text-white">{venue.entry_cover_info}</div>
              <div className="mt-1 text-slate-400">
                {venue.contact_phone || "No direct phone"} · {venue.group_suitability}
              </div>
              {venue.booking_url && (
                <a
                  href={venue.booking_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-violet-300 hover:underline"
                >
                  External Booking Link <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Partner Offers & Attribution Code Generator */}
      {isPartner ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="nc-card p-6 lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-white">Verified Partner Offers</h2>
            {venue.active_offers.length === 0 ? (
              <p className="text-xs text-slate-400">No active offers published right now.</p>
            ) : (
              venue.active_offers.map((offer) => (
                <div
                  key={offer.id}
                  className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-white">
                      <Tag className="h-4 w-4 text-cyan-300" /> {offer.title}
                    </div>
                    <Badge variant="partner">Min Group: {offer.min_group_size}+</Badge>
                  </div>
                  <p className="text-xs text-slate-300">{offer.description}</p>
                  <div className="grid gap-2 text-[11px] text-slate-400 sm:grid-cols-2">
                    <div>Min Spend: ₹{offer.min_spend_inr.toLocaleString()}</div>
                    <div>
                      Validity: {offer.valid_from} to {offer.valid_until}
                    </div>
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

          <div className="nc-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <QrCode className="h-4 w-4 text-violet-400" /> Generate Attribution Pass
            </div>
            <p className="text-xs text-slate-400">
              Present this QR or redemption code at the venue so the partner can verify eligibility
              and attribute the completed bill.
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
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedPlanId}
                  onChange={(e) => setSelectedPlanId(e.target.value)}
                  className="nc-input text-xs"
                >
                  <option value="">Solo / Direct Visit (No linked group)</option>
                  {myGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.current_member_count} members)
                    </option>
                  ))}
                </select>
                <button onClick={generateCode} className="nc-btn-primary w-full text-xs">
                  Generate QR & Code
                </button>
              </>
            )}

            {visitCode && (
              <div className="rounded-xl border border-violet-500/40 bg-[#080C1A] p-4 text-center space-y-3">
                <div className="mx-auto inline-block rounded-xl bg-white p-2.5">
                  <QRCodeSVG value={visitCode.qr_payload} size={136} />
                </div>
                <div className="font-mono text-sm font-extrabold text-violet-300">
                  {visitCode.redemption_code}
                </div>
                <div className="text-[11px] text-slate-400">
                  Status: {visitCode.status} · Group Size: {visitCode.group_size_at_visit}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="nc-card flex items-start gap-3 p-5 text-xs text-slate-300">
          <AlertCircle className="h-5 w-5 text-slate-400 shrink-0" />
          <div>
            <strong>General Venue Information:</strong> This venue is listed for discovery
            convenience and does not currently have an active Verified Partner Offer or QR
            attribution agreement with NiteCircle.
          </div>
        </div>
      )}
    </div>
  );
};
