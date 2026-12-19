import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapPin, Search, Filter } from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { Venue } from "../types";
import { VenueCard } from "../components/VenueCard";
import { StaggerGrid, StaggerItem, CardSkeletonGrid } from "../components/MotionPrimitives";

export const ExplorePlacesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const cachedInitial = getCachedData("/venues")?.venues || [];
  const [venues, setVenues] = useState<Venue[]>(cachedInitial);
  const [loading, setLoading] = useState(cachedInitial.length === 0);
  const [filters, setFilters] = useState({
    q: "",
    area: searchParams.get("area") || "",
    category: "",
    ambience: "",
    activity: "",
    late_night: false,
    has_offers: false,
    partner_only: false,
  });

  const loadVenues = async () => {
    const qs = new URLSearchParams();
    if (filters.q) qs.set("q", filters.q);
    if (filters.area) qs.set("area", filters.area);
    if (filters.category) qs.set("category", filters.category);
    if (filters.ambience) qs.set("ambience", filters.ambience);
    if (filters.activity) qs.set("activity", filters.activity);
    if (filters.late_night) qs.set("late_night", "true");
    if (filters.has_offers) qs.set("has_offers", "true");
    if (filters.partner_only) qs.set("partner_only", "true");

    const path = qs.toString() ? `/venues?${qs.toString()}` : "/venues";
    const cached = getCachedData(path)?.venues;
    if (cached) {
      setVenues(cached);
      setLoading(false);
    } else if (venues.length === 0) {
      setLoading(true);
    }

    try {
      const res = await apiRequest<{ venues: Venue[] }>(path);
      setVenues(res.venues || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVenues();
  }, [filters.area, filters.category, filters.late_night, filters.has_offers, filters.partner_only]);

  const verifiedPartners = venues.filter((v) => v.partner_status === "verified_partner");
  const generalVenues = venues.filter((v) => v.partner_status !== "verified_partner");

  return (
    <div className="space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
          <MapPin className="h-3.5 w-3.5" /> Primary Journey 02 · Explore Places
        </div>
        <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
          Discover Delhi NCR Nightlife & Dining Venues
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Completely free & independent of group formation—browse Verified Partner Offers and
          General Venue Information anytime.
        </p>
      </div>

      {/* Filters */}
      <div className="nc-card space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Filter className="h-3.5 w-3.5 text-blue-400" /> Venue Filters
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <input
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && loadVenues()}
              placeholder="Search venue name..."
              className="nc-input pl-9"
            />
          </div>
          <select
            value={filters.area}
            onChange={(e) => setFilters({ ...filters, area: e.target.value })}
            className="nc-input"
          >
            <option value="">All Delhi NCR Areas</option>
            <option value="Hauz Khas">Hauz Khas</option>
            <option value="Connaught Place">Connaught Place</option>
            <option value="Aerocity">Aerocity</option>
            <option value="Saket">Saket</option>
            <option value="Greater Kailash">Greater Kailash</option>
            <option value="Dwarka">Dwarka</option>
            <option value="Cyber Hub">Cyber Hub, Gurugram</option>
            <option value="Sector 29">Sector 29, Gurugram</option>
            <option value="Noida">Noida / Greater Noida</option>
          </select>
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="nc-input"
          >
            <option value="">All Place Categories</option>
            <option value="Nightclubs">Nightclubs</option>
            <option value="Pubs">Pubs</option>
            <option value="Lounges">Lounges</option>
            <option value="Rooftop">Rooftop Restaurants</option>
            <option value="Live music">Live Music Venues</option>
          </select>
          <input
            value={filters.ambience}
            onChange={(e) => setFilters({ ...filters, ambience: e.target.value })}
            placeholder="Ambience (Rooftop, Jazz...)"
            className="nc-input"
          />
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={filters.late_night}
              onChange={(e) => setFilters({ ...filters, late_night: e.target.checked })}
            />
            Verified Late-Night Hours
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={filters.has_offers}
              onChange={(e) => setFilters({ ...filters, has_offers: e.target.checked })}
            />
            Active Partner Offers Only
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={filters.partner_only}
              onChange={(e) => setFilters({ ...filters, partner_only: e.target.checked })}
            />
            Verified Partners Only
          </label>
          <button onClick={loadVenues} className="nc-btn-secondary py-1.5 text-xs">
            Apply
          </button>
        </div>
      </div>

      {loading ? (
        <CardSkeletonGrid count={4} />
      ) : (
        <>
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-white">
                Verified Partner Venues & Offers ({verifiedPartners.length})
              </h2>
              <span className="text-xs text-cyan-300">QR / Redemption Code Attribution Supported</span>
            </div>
            <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {verifiedPartners.map((v) => (
                <StaggerItem key={v.id}>
                  <VenueCard venue={v} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          </section>

          {generalVenues.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-white">
                  General Venue Information ({generalVenues.length})
                </h2>
                <span className="text-xs text-slate-400">
                  Public directory listings — not official commercial partners
                </span>
              </div>
              <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {generalVenues.map((v) => (
                  <StaggerItem key={v.id}>
                    <VenueCard venue={v} />
                  </StaggerItem>
                ))}
              </StaggerGrid>
            </section>
          )}
        </>
      )}
    </div>
  );
};
