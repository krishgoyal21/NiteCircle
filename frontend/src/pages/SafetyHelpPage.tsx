import React, { useEffect, useState } from "react";
import { ShieldAlert, PhoneCall, Ban, LifeBuoy } from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";

export const SafetyHelpPage: React.FC = () => {
  const { user } = useAuth();
  const [info, setInfo] = useState<any>(null);
  const [blocked, setBlocked] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [category, setCategory] = useState("general");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadAll = async () => {
    try {
      const sInfo = await apiRequest("/safety/disclaimer");
      setInfo(sInfo);
      if (user) {
        const [bRes, tRes] = await Promise.all([
          apiRequest<{ blocked_users: any[] }>("/safety/blocks"),
          apiRequest<{ tickets: any[] }>("/safety/tickets"),
        ]);
        setBlocked(bRes.blocked_users || []);
        setTickets(tRes.tickets || []);
      }
    } catch {
      // keep UI clean on network error
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  const unblock = async (uid: number) => {
    await apiRequest(`/safety/unblock/${uid}`, { method: "DELETE" });
    loadAll();
  };

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/safety/tickets", {
      method: "POST",
      body: JSON.stringify({ category, subject, description }),
    });
    setSubject("");
    setDescription("");
    setFeedback("Support / appeal ticket submitted.");
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="nc-card-elevated border-amber-500/35 p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-6 w-6 text-amber-300 shrink-0 mt-0.5" />
          <div>
            <h1 className="text-xl font-extrabold text-white">Safety, Trust & Help Center</h1>
            <p className="mt-1.5 text-sm font-medium text-amber-200">
              {info?.safety_disclaimer ||
                "Identity verification helps improve trust but does not guarantee another member's behaviour or personal safety."}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Emergency Contacts */}
        <div className="nc-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <PhoneCall className="h-4 w-4 text-rose-400" /> India / Delhi NCR Emergency Helplines
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {info?.emergency_contacts_india?.map((c: any) => (
              <div key={c.label} className="rounded-xl border border-slate-800 bg-[#080C1A] p-3">
                <div className="text-xs text-slate-400">{c.label}</div>
                <div className="mt-1 text-lg font-extrabold text-rose-300">{c.number}</div>
              </div>
            ))}
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
            {info?.best_practices?.map((tip: string) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>

        {/* Support / Appeal Ticket Form */}
        {user && (
          <form onSubmit={submitTicket} className="nc-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <LifeBuoy className="h-4 w-4 text-violet-400" /> Support, Refund & Appeal Desk
            </div>
            {feedback && <div className="text-xs text-emerald-300">{feedback}</div>}
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="nc-input text-xs">
              <option value="general">General Support</option>
              <option value="safety_escalation">Safety Escalation</option>
              <option value="appeal">Account / KYC Appeal</option>
              <option value="refund">Registration Fee Refund Query</option>
              <option value="cancellation">Plan Cancellation Help</option>
            </select>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="nc-input"
            />
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your issue or escalation..."
              className="nc-input"
            />
            <button type="submit" className="nc-btn-primary w-full">
              Submit Support Ticket
            </button>
          </form>
        )}
      </div>

      {user && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="nc-card p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Ban className="h-4 w-4 text-rose-400" /> Blocked Users ({blocked.length})
            </h2>
            <div className="mt-4 space-y-2.5">
              {blocked.length === 0 ? (
                <p className="text-xs text-slate-500">You have not blocked any users.</p>
              ) : (
                blocked.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs"
                  >
                    <span className="font-bold text-white">{b.blocked_user?.full_name}</span>
                    <button onClick={() => unblock(b.blocked_user.id)} className="nc-btn-secondary py-1 text-xs">
                      Unblock
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="nc-card p-6">
            <h2 className="text-base font-bold text-white">My Support & Appeal Tickets</h2>
            <div className="mt-4 space-y-2.5">
              {tickets.length === 0 ? (
                <p className="text-xs text-slate-500">No open tickets.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-800 bg-[#080C1A] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{t.subject}</span>
                      <Badge variant={t.status === "resolved" ? "verified" : "pending"}>{t.status}</Badge>
                    </div>
                    <p className="mt-1 text-slate-400">{t.description}</p>
                    {t.admin_response && (
                      <div className="mt-2 rounded-lg bg-violet-500/10 p-2 text-violet-200">
                        Admin Response: {t.admin_response}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
