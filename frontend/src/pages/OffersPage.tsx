import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Tag, QrCode, Calendar, Users, AlertCircle } from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { Offer } from "../types";
import { Badge } from "../components/Badge";
import { SpotlightCard } from "../components/MotionPrimitives";

export const OffersPage: React.FC = () => {
  const cached = getCachedData("/venues/offers")?.offers || [];
  const [offers, setOffers] = useState<Offer[]>(cached);
  const [loading, setLoading] = useState(cached.length === 0);
  const [areaFilter, setAreaFilter] = useState("");

  useEffect(() => {
    apiRequest<{ offers: Offer[] }>("/venues/offers")
      .then((res) => setOffers(res.offers || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = areaFilter
    ? offers.filter((o) => (o.venue_area || "").toLowerCase().includes(areaFilter.toLowerCase()))
    : offers;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="pink">Approved Partner Benefits</Badge>
          <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
            Exclusive Group Offers &amp; Perks
          </h1>
          <p className="mt-1 text-sm text-[#A6A3AF]">
            Active verified-partner offers across Delhi NCR. Minimum group size, valid dates, and exclusions are enforced transparently.
          </p>
        </div>
        <input
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          placeholder="Filter by NCR area (Hauz Khas, Cyber Hub...)"
          className="nc-input max-w-xs"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#A6A3AF]">Loading approved offers...</div>
      ) : filtered.length === 0 ? (
        <div className="nc-card p-10 text-center text-sm text-[#A6A3AF]">
          No active approved offers match your filter.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((o) => (
            <SpotlightCard key={o.id} className="flex flex-col justify-between p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="success">Verified Partner Offer</Badge>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C084FC]">
                    <Users className="h-3.5 w-3.5" /> Min {o.min_group_size}+ members
                  </span>
                </div>

                <h2 className="mt-3 text-xl font-bold text-white">{o.title}</h2>
                <div className="mt-1 text-xs font-semibold text-[#EC4899]">
                  {o.venue_name} · {o.venue_area}
                </div>
                <p className="mt-2 text-sm text-[#A6A3AF]">{o.description}</p>

                <div className="mt-4 grid gap-2 rounded-xl border border-white/10 bg-[#111017] p-3.5 text-xs text-[#A6A3AF]">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#A855F7]" /> Valid: {o.valid_from} to {o.valid_until}
                    </span>
                    <span className="font-semibold text-white">Min Spend: ₹{o.min_spend_inr}</span>
                  </div>
                  {o.exclusions && (
                    <div className="flex items-start gap-1.5 text-[11px] text-[#F59E0B]">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>Exclusions: {o.exclusions}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#A6A3AF]">
                  <Tag className="h-3.5 w-3.5 text-[#EC4899]" /> QR attribution at venue
                </span>
                <Link to={`/venues/${o.venue_id}`} className="nc-btn-primary py-2 text-xs">
                  <QrCode className="h-3.5 w-3.5" /> Open Venue &amp; Claim QR
                </Link>
              </div>
            </SpotlightCard>
          ))}
        </div>
      )}
    </div>
  );
};
