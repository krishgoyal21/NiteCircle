import React from "react";
import { Link } from "react-router-dom";
import { MapPin, Clock, Tag, Users } from "lucide-react";
import { Venue } from "../types";
import { prefetchApi } from "../api/client";
import { Badge } from "./Badge";
import { SpotlightCard, LivePulse } from "./MotionPrimitives";

export const VenueCard: React.FC<{ venue: Venue }> = ({ venue }) => {
  const isPartner = venue.partner_status === "verified_partner";
  const imgUrl = venue.gallery_urls?.[0];

  return (
    <div onMouseEnter={() => prefetchApi(`/venues/${venue.id}`)} className="h-full">
    <SpotlightCard className="h-full" glowColor={isPartner ? "rgba(6, 182, 212, 0.22)" : "rgba(139, 92, 246, 0.18)"}>
      <Link to={`/venues/${venue.id}`} className="group block h-full">
        <div className="relative h-44 w-full overflow-hidden bg-gradient-to-br from-violet-950/80 via-slate-900 to-blue-950/70">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={venue.name}
              className="h-full w-full object-cover opacity-85 transition duration-700 group-hover:scale-110"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1022] via-[#0B1022]/25 to-transparent" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {isPartner ? (
              <Badge variant="partner" icon="partner">
                Verified Partner
              </Badge>
            ) : (
              <Badge variant="neutral">General Venue Info</Badge>
            )}
            {venue.is_late_night && venue.hours_verified && (
              <Badge variant="violet">Late Night</Badge>
            )}
          </div>
          {isPartner && (
            <div className="absolute right-3 top-3 rounded-full bg-black/50 px-2.5 py-1 backdrop-blur-md">
              <LivePulse label="QR Ready" color="cyan" />
            </div>
          )}
          {venue.active_offers?.length > 0 && (
            <div className="absolute bottom-3 left-3">
              <Badge variant="verified" icon="sparkles">
                {venue.active_offers[0].title}
              </Badge>
            </div>
          )}
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-lg font-bold text-white transition group-hover:text-cyan-300">
              {venue.name}
            </h3>
            <span className="shrink-0 text-xs font-medium text-slate-400">{venue.price_band}</span>
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
            <MapPin className="h-3.5 w-3.5 text-violet-400" />
            <span>{venue.area}</span>
          </div>

          <p className="mt-2.5 line-clamp-2 text-sm text-slate-400">{venue.description}</p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {venue.ambience_tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] text-slate-300"
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-blue-400" />
              {venue.group_suitability}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-violet-400" />
              {venue.hours_verified ? "Hours Verified" : "Unverified Hours"}
            </span>
          </div>
          {venue.entry_cover_info && (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
              <Tag className="h-3 w-3 text-violet-400" />
              <span className="truncate">{venue.entry_cover_info}</span>
            </div>
          )}
        </div>
      </Link>
    </SpotlightCard>
    </div>
  );
};
