import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";

export const NotificationsPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const [items, setItems] = useState<any[]>([]);

  const load = async () => {
    const res = await apiRequest<{ notifications: any[] }>("/wallet/notifications");
    setItems(res.notifications || []);
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    await apiRequest("/wallet/notifications/read-all", { method: "POST" });
    await load();
    await refreshUser();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Notifications</h1>
          <p className="mt-1 text-sm text-slate-400">
            Updates on group approvals, plan edits, reward milestones, and verification status.
          </p>
        </div>
        <button onClick={markAllRead} className="nc-btn-secondary text-xs">
          <CheckCheck className="h-4 w-4 text-emerald-400" /> Mark All Read
        </button>
      </div>

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="nc-card p-10 text-center text-sm text-slate-400">
            <Bell className="mx-auto mb-2 h-7 w-7 text-slate-500" />
            You&apos;re all caught up!
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`nc-card flex items-start justify-between gap-4 p-4 ${
                !n.is_read ? "border-violet-500/45 bg-violet-500/10" : ""
              }`}
            >
              <div>
                <div className="text-sm font-bold text-white">{n.title}</div>
                <p className="mt-1 text-xs text-slate-300">{n.body}</p>
                <div className="mt-1.5 text-[11px] text-slate-500">
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
              {n.link_path && (
                <Link to={n.link_path} className="nc-btn-secondary shrink-0 py-1.5 text-xs">
                  Open →
                </Link>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
