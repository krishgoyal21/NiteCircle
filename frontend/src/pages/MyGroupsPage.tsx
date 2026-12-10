import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users, MessageSquare } from "lucide-react";
import { apiRequest, getCachedData } from "../api/client";
import { Plan } from "../types";
import { PlanCard } from "../components/PlanCard";
import { StaggerGrid, StaggerItem, CardSkeletonGrid } from "../components/MotionPrimitives";

export const MyGroupsPage: React.FC = () => {
  const cached = getCachedData("/plans/my-groups")?.groups || [];
  const [groups, setGroups] = useState<Plan[]>(cached);
  const [loading, setLoading] = useState(cached.length === 0);

  useEffect(() => {
    apiRequest<{ groups: Plan[] }>("/plans/my-groups")
      .then((res) => setGroups(res.groups || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">My Groups & Requests</h1>
          <p className="mt-1 text-sm text-slate-400">
            Track your active social plans, pending join requests, and 10-member milestones.
          </p>
        </div>
        <Link to="/messages" className="nc-btn-secondary text-xs">
          <MessageSquare className="h-4 w-4 text-violet-400" /> Open Messages
        </Link>
      </div>

      {loading ? (
        <CardSkeletonGrid count={3} />
      ) : groups.length === 0 ? (
        <div className="nc-card p-10 text-center">
          <Users className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 text-sm text-slate-400">
            You haven&apos;t joined or created any plans yet.
          </p>
          <Link to="/plans" className="nc-btn-primary mt-4">
            Find Your People
          </Link>
        </div>
      ) : (
        <StaggerGrid className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <StaggerItem key={g.id}>
              <PlanCard plan={g} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
};
