import React, { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { io, Socket } from "socket.io-client";
import {
  Send,
  Users,
  ShieldAlert,
  Flag,
  Ban,
  MessageSquare,
  BarChart2,
  CheckCircle2,
  MapPin,
  Pin,
  Plus,
  LogOut,
} from "lucide-react";
import { apiRequest, getStoredToken, getCachedData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { LivePulse, ActionModal } from "../components/MotionPrimitives";
import { GroupPoll } from "../types";

export const MessagesPage: React.FC = () => {
  const cachedChats = getCachedData("/chats")?.chats || [];
  const [chats, setChats] = useState<any[]>(cachedChats);
  const [loading, setLoading] = useState(cachedChats.length === 0);

  useEffect(() => {
    apiRequest<{ chats: any[] }>("/chats")
      .then((res) => setChats(res.chats || []))
      .catch(() => setChats([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Group Chats</h1>
        <p className="mt-1 text-sm text-[#A6A3AF]">
          Private group chats, venue voting polls, and attendance coordination—unlocked once your group membership is approved.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#A6A3AF]">Loading chats...</div>
      ) : chats.length === 0 ? (
        <div className="nc-card p-10 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-[#A6A3AF]" />
          <p className="mt-3 text-sm text-[#A6A3AF]">No active group chats yet. Join a group first!</p>
          <Link to="/plans" className="nc-btn-primary mt-4">
            Browse Groups
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {chats.map((c, idx) => (
            <motion.div
              key={c.chat_id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Link
                to={`/chat/${c.chat_id}`}
                className="nc-card flex flex-wrap items-center justify-between gap-3 p-4 transition hover:border-[#A855F7]/50 sm:p-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-bold text-white">{c.plan.title}</span>
                    <Badge variant="violet">{c.plan.current_member_count} members</Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-[#A6A3AF]">
                    {c.last_message ? c.last_message.content : "No messages yet"}
                  </p>
                </div>
                <span className="nc-btn-secondary shrink-0 py-1.5 text-xs">Open Chat →</span>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};

export const GroupChatPage: React.FC = () => {
  const { chatId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [chatData, setChatData] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [polls, setPolls] = useState<GroupPoll[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chat" | "polls" | "members">("chat");
  const [sideTab, setSideTab] = useState<"polls" | "members">("polls");
  const [reportMsg, setReportMsg] = useState<any>(null);
  const [notice, setNotice] = useState("");

  // Create Poll state
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollType, setPollType] = useState<"venue_vote" | "time_vote" | "general">("venue_vote");
  const [pollOptionsText, setPollOptionsText] = useState(
    "The Velvet Rooftop (Hauz Khas)\nSaffron & Vinyl (Cyber Hub)\nConnaught Speakeasy (CP)"
  );

  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadChat = async () => {
    try {
      const res = await apiRequest<any>(`/chats/${chatId}`);
      setChatData(res);
      setMessages(res.messages || []);
      setPolls(res.polls || []);
      setAttendance(res.attendance || []);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadChat();

    const isVercel =
      typeof window !== "undefined" &&
      (window.location.hostname.endsWith(".vercel.app") ||
        import.meta.env.VITE_DISABLE_SOCKETIO === "true");

    let socket: Socket | null = null;
    if (!isVercel) {
      const token = getStoredToken();
      socket = io("/", {
        transports: ["polling", "websocket"],
        reconnectionAttempts: 5,
      });
      socketRef.current = socket;

      socket.on("connect", () => {
        setConnected(true);
        socket?.emit("join_chat", { token, chat_id: Number(chatId) });
      });

      socket.on("disconnect", () => {
        setConnected(false);
      });

      socket.on("new_message", (msg: any) => {
        if (Number(msg.chat_id) === Number(chatId)) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        }
      });

      socket.on("poll_updated", (poll: GroupPoll) => {
        if (Number(poll.chat_id) === Number(chatId)) {
          setPolls((prev) => {
            const exists = prev.some((p) => p.id === poll.id);
            return exists ? prev.map((p) => (p.id === poll.id ? poll : p)) : [poll, ...prev];
          });
        }
      });
    } else {
      setConnected(true);
    }

    const pollTimer = setInterval(() => {
      if (isVercel || !socket?.connected) {
        loadChat();
      }
    }, 3500);

    return () => {
      clearInterval(pollTimer);
      if (socket) {
        socket.emit("leave_chat", { chat_id: Number(chatId) });
        socket.disconnect();
      }
    };
  }, [chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, mobileTab]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setError("");
    try {
      const res = await apiRequest<{ message: any }>(`/chats/${chatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: text }),
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setText("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = pollOptionsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!pollQuestion.trim() || options.length < 2) {
      setError("Provide a poll question and at least 2 options (one per line).");
      return;
    }
    try {
      const res = await apiRequest<{ poll: GroupPoll }>(`/chats/${chatId}/polls`, {
        method: "POST",
        body: JSON.stringify({
          question: pollQuestion.trim(),
          poll_type: pollType,
          options,
        }),
      });
      setPolls((prev) => [res.poll, ...prev.filter((p) => p.id !== res.poll.id)]);
      setPollQuestion("");
      setShowPollForm(false);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleVotePoll = async (pollId: number, optionId: number) => {
    try {
      const res = await apiRequest<{ poll: GroupPoll }>(`/chats/${chatId}/polls/${pollId}/vote`, {
        method: "POST",
        body: JSON.stringify({ option_id: optionId }),
      });
      setPolls((prev) => prev.map((p) => (p.id === pollId ? res.poll : p)));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAttendance = async (status: "going" | "maybe" | "not_going") => {
    if (!chatData?.plan?.id) return;
    try {
      const res = await apiRequest<{ attendance: any[] }>(
        `/plans/${chatData.plan.id}/attendance`,
        {
          method: "POST",
          body: JSON.stringify({ status }),
        }
      );
      setAttendance(res.attendance || []);
      setNotice(`Attendance updated to '${status.replace("_", " ")}'.`);
      setTimeout(() => setNotice(""), 2500);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleLeaveGroup = async () => {
    if (!chatData?.plan?.id) return;
    try {
      await apiRequest(`/plans/${chatData.plan.id}/withdraw`, { method: "POST" });
      navigate("/my-groups");
    } catch (err: any) {
      setError(err.message);
    }
  };

  const confirmReportMessage = async (reason: string) => {
    if (!reportMsg) return;
    await apiRequest("/safety/report", {
      method: "POST",
      body: JSON.stringify({
        target_type: "message",
        target_id: reportMsg.id,
        target_user_id: reportMsg.sender_id,
        reason,
      }),
    });
    setNotice("Message reported to platform moderation.");
    setTimeout(() => setNotice(""), 3500);
  };

  const blockSender = async (senderId: number) => {
    await apiRequest("/safety/block", {
      method: "POST",
      body: JSON.stringify({ user_id: senderId }),
    });
    await loadChat();
  };

  if (error && !chatData) {
    return (
      <div className="nc-card mx-auto max-w-xl p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-rose-400" />
        <h2 className="mt-3 text-lg font-bold text-white">Access Denied</h2>
        <p className="mt-1 text-sm text-rose-300">{error}</p>
        <Link to="/plans" className="nc-btn-primary mt-5">
          Back to Groups
        </Link>
      </div>
    );
  }

  const myAtt = attendance.find((a) => a.user_id === user?.id)?.status;
  const goingCount = attendance.filter((a) => a.status === "going").length;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Main Chat Pane */}
      <div
        className={`nc-card-elevated flex h-[calc(100dvh-14.5rem)] min-h-[420px] flex-col overflow-hidden lg:col-span-7 lg:h-[calc(100vh-11rem)] ${
          mobileTab !== "chat" ? "hidden lg:flex" : "flex"
        }`}
      >
        {/* Pinned Event & Venue Header */}
        <div className="border-b border-white/10 bg-[#111017]/90 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#C084FC]">
                <Pin className="h-3 w-3" /> Pinned Event Details
              </div>
              <Link
                to={`/plans/${chatData?.plan?.id}`}
                className="block truncate text-sm font-bold text-white hover:text-[#C084FC] sm:text-base"
              >
                {chatData?.plan?.title || "Group Chat"}
              </Link>
              <div className="truncate text-[11px] text-[#A6A3AF]">
                {chatData?.plan?.event_date} · {chatData?.plan?.start_time} ·{" "}
                {chatData?.plan?.meeting_area}
                {chatData?.venue ? ` · 📍 ${chatData.venue.name}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileTab("polls")}
                className="inline-flex items-center gap-1 rounded-full border border-[#A855F7]/30 bg-[#A855F7]/15 px-2.5 py-1 text-[11px] font-semibold text-[#C084FC] lg:hidden"
              >
                <BarChart2 className="h-3.5 w-3.5" /> Polls ({polls.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileTab("members")}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-white lg:hidden"
              >
                <Users className="h-3.5 w-3.5 text-[#C084FC]" /> {chatData?.members?.length || 0}
              </button>
              <div className="rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1">
                <LivePulse
                  label={connected ? "Live" : "Sync"}
                  color={connected ? "emerald" : "violet"}
                />
              </div>
            </div>
          </div>

          {/* Attendance Confirmation Strip */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
            <span className="text-[#A6A3AF]">
              Confirm Attendance ({goingCount} going):
            </span>
            <div className="flex gap-1.5">
              {(["going", "maybe", "not_going"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleAttendance(st)}
                  className={`rounded-lg border px-2.5 py-0.5 font-semibold capitalize transition ${
                    myAtt === st
                      ? "border-[#22C55E] bg-[#22C55E]/20 text-[#22C55E]"
                      : "border-white/10 bg-[#191620] text-[#A6A3AF] hover:text-white"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-5">
          <AnimatePresence initial={false}>
            {messages.map((m) => {
              if (m.message_type === "system") {
                return (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="mx-auto max-w-md rounded-xl border border-[#A855F7]/30 bg-[#A855F7]/10 px-3.5 py-2 text-center text-xs text-[#C084FC]"
                  >
                    {m.content}
                  </motion.div>
                );
              }
              const mine = m.sender_id === user?.id;
              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm shadow-md sm:max-w-[78%] sm:px-4 ${
                      mine
                        ? "bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white"
                        : "border border-white/10 bg-[#111017] text-white"
                    }`}
                  >
                    {!mine && (
                      <div className="mb-1 flex items-center justify-between gap-3 text-[11px] font-bold text-[#C084FC]">
                        <Link to={`/members/${m.sender_id}`} className="truncate hover:underline">
                          {m.sender?.full_name || "Member"}
                        </Link>
                        <span className="flex shrink-0 gap-2">
                          <button
                            onClick={() => setReportMsg(m)}
                            title="Report Message"
                            className="p-0.5 text-[#F59E0B] hover:scale-110"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                          {m.sender_id && (
                            <button
                              onClick={() => blockSender(m.sender_id)}
                              title="Block User"
                              className="p-0.5 text-rose-300 hover:scale-110"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </span>
                      </div>
                    )}
                    <div className="break-words">{m.content}</div>
                  </div>
                  <span className="mt-1 text-[10px] text-[#A6A3AF]">
                    {new Date(m.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
          <div ref={bottomRef} />
        </div>

        {notice && <div className="px-4 pb-2 text-xs text-[#22C55E]">{notice}</div>}
        {error && <div className="px-4 pb-2 text-xs text-rose-300">{error}</div>}

        <form onSubmit={sendMessage} className="flex gap-2 border-t border-white/10 p-3 sm:p-4">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Coordinate plans, arrival time & venue vibe..."
            className="nc-input flex-1"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="nc-btn-primary shrink-0 px-3.5 sm:px-4"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Right Coordination Column: Polls / Venue Voting & Members */}
      <div
        className={`nc-card flex h-[calc(100dvh-14.5rem)] min-h-[420px] flex-col overflow-hidden lg:col-span-5 lg:h-[calc(100vh-11rem)] ${
          mobileTab === "chat" ? "hidden lg:flex" : "flex"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setSideTab("polls");
                setMobileTab("polls");
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                (mobileTab === "polls" || (mobileTab === "chat" && sideTab === "polls"))
                  ? "bg-[#A855F7]/20 text-[#C084FC]"
                  : "text-[#A6A3AF] hover:text-white"
              }`}
            >
              <BarChart2 className="mr-1 inline h-3.5 w-3.5" /> Polls &amp; Voting ({polls.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSideTab("members");
                setMobileTab("members");
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                (mobileTab === "members" || (mobileTab === "chat" && sideTab === "members"))
                  ? "bg-[#A855F7]/20 text-[#C084FC]"
                  : "text-[#A6A3AF] hover:text-white"
              }`}
            >
              <Users className="mr-1 inline h-3.5 w-3.5" /> Members ({chatData?.members?.length || 0})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMobileTab("chat")}
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-semibold text-[#C084FC] lg:hidden"
          >
            Back
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Linked Venue Box */}
          {chatData?.venue && (
            <Link
              to={`/venues/${chatData.venue.id}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#A855F7]/30 bg-[#111017] p-3 text-xs hover:border-[#EC4899]/40"
            >
              <div>
                <div className="text-[10px] font-bold uppercase text-[#C084FC]">Venue Selected</div>
                <div className="font-bold text-white">{chatData.venue.name}</div>
                <div className="text-[11px] text-[#A6A3AF]">{chatData.venue.area}</div>
              </div>
              <MapPin className="h-4 w-4 text-[#EC4899]" />
            </Link>
          )}

          {(mobileTab === "polls" || (mobileTab === "chat" && sideTab === "polls")) && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#A6A3AF]">
                  Venue &amp; Time Polls
                </span>
                <button
                  type="button"
                  onClick={() => setShowPollForm(!showPollForm)}
                  className="nc-btn-secondary py-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> New Poll
                </button>
              </div>

              {showPollForm && (
                <form
                  onSubmit={handleCreatePoll}
                  className="space-y-2.5 rounded-xl border border-[#A855F7]/30 bg-[#111017] p-3.5 text-xs"
                >
                  <select
                    value={pollType}
                    onChange={(e) => setPollType(e.target.value as any)}
                    className="nc-input py-1.5 text-xs"
                  >
                    <option value="venue_vote">Venue Voting Poll</option>
                    <option value="time_vote">Date / Time Coordination</option>
                    <option value="general">General Group Poll</option>
                  </select>
                  <input
                    required
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="Poll question (e.g., Which venue after 10 PM?)"
                    className="nc-input py-1.5 text-xs"
                  />
                  <textarea
                    rows={3}
                    value={pollOptionsText}
                    onChange={(e) => setPollOptionsText(e.target.value)}
                    placeholder="One option per line..."
                    className="nc-input py-1.5 text-xs"
                  />
                  <button type="submit" className="nc-btn-primary w-full py-1.5 text-xs">
                    Publish Poll to Group
                  </button>
                </form>
              )}

              {polls.length === 0 ? (
                <p className="text-xs text-[#A6A3AF]">
                  No polls yet. Create a venue or time poll for everyone to vote!
                </p>
              ) : (
                polls.map((poll) => (
                  <div
                    key={poll.id}
                    className="space-y-2.5 rounded-xl border border-white/10 bg-[#111017] p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Badge variant="violet">{poll.poll_type.replace("_", " ")}</Badge>
                        <div className="mt-1.5 font-bold text-white">{poll.question}</div>
                      </div>
                      <span className="text-[11px] text-[#A6A3AF]">{poll.total_votes} votes</span>
                    </div>
                    <div className="space-y-1.5">
                      {poll.options.map((opt) => {
                        const selected = poll.my_option_id === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleVotePoll(poll.id, opt.id)}
                            className={`relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left transition ${
                              selected
                                ? "border-[#A855F7] bg-[#A855F7]/20"
                                : "border-white/10 bg-[#191620] hover:border-white/25"
                            }`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 bg-[#A855F7]/20 transition-all"
                              style={{ width: `${opt.percentage}%` }}
                            />
                            <div className="relative z-10 flex items-center justify-between">
                              <span className="flex items-center gap-1.5 font-medium text-white">
                                {selected && <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />}
                                {opt.label}
                              </span>
                              <span className="font-mono text-[11px] text-[#C084FC]">
                                {opt.percentage}% ({opt.vote_count})
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {(mobileTab === "members" || (mobileTab === "chat" && sideTab === "members")) && (
            <div className="space-y-2.5">
              {chatData?.members?.map((m: any) => {
                const att = attendance.find((a) => a.user_id === m.user_id);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111017] p-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/members/${m.user_id}`}
                          className="font-bold text-white hover:text-[#C084FC]"
                        >
                          {m.user?.full_name}
                        </Link>
                        {m.role === "host" && <Badge variant="violet">Host</Badge>}
                      </div>
                      <div className="text-[11px] text-[#22C55E]">{m.user?.verification_badge}</div>
                    </div>
                    {att && (
                      <Badge
                        variant={
                          att.status === "going"
                            ? "success"
                            : att.status === "maybe"
                            ? "warning"
                            : "danger"
                        }
                      >
                        {att.status.replace("_", " ")}
                      </Badge>
                    )}
                  </div>
                );
              })}

              {chatData?.plan && user?.id !== chatData.plan.host_id && (
                <button
                  type="button"
                  onClick={handleLeaveGroup}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <LogOut className="h-3.5 w-3.5" /> Leave Group
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <ActionModal
        open={!!reportMsg}
        title="Report Chat Message"
        description="Flag this message for review by our Safety & Moderation team."
        placeholder="Reason for reporting..."
        confirmLabel="Submit Report"
        danger
        onClose={() => setReportMsg(null)}
        onConfirm={confirmReportMessage}
      />
    </div>
  );
};
