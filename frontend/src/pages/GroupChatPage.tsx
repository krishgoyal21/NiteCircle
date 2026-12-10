import React, { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { io, Socket } from "socket.io-client";
import { Send, Users, ShieldAlert, Flag, Ban, MessageSquare } from "lucide-react";
import { apiRequest, getStoredToken, getCachedData } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/Badge";
import { LivePulse, ActionModal } from "../components/MotionPrimitives";

export const MessagesPage: React.FC = () => {
  const cachedChats = getCachedData("/chats")?.chats || [];
  const [chats, setChats] = useState<any[]>(cachedChats);
  const [loading, setLoading] = useState(cachedChats.length === 0);

  useEffect(() => {
    apiRequest<{ chats: any[] }>("/chats")
      .then((res) => setChats(res.chats || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Group Chats</h1>
        <p className="mt-1 text-sm text-slate-400">
          Member-only real-time chats unlocked automatically once your membership is accepted.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">Loading chats...</div>
      ) : chats.length === 0 ? (
        <div className="nc-card p-10 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 text-sm text-slate-400">No active group chats yet. Join a plan first!</p>
          <Link to="/plans" className="nc-btn-primary mt-4">
            Browse Plans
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
                className="nc-card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5 transition hover:border-violet-500/45"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-bold text-white">{c.plan.title}</span>
                    <Badge variant="violet">{c.plan.current_member_count} members</Badge>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-400">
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
  const [chatData, setChatData] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [mobileTab, setMobileTab] = useState<"chat" | "members">("chat");
  const [reportMsg, setReportMsg] = useState<any>(null);
  const [notice, setNotice] = useState("");
  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadChat = async () => {
    try {
      const res = await apiRequest<any>(`/chats/${chatId}`);
      setChatData(res);
      setMessages(res.messages || []);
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
    } else {
      setConnected(true);
    }

    // Automatic REST sync fallback for serverless hosts (e.g., Vercel) or transient socket drops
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

  const reportMessage = (msg: any) => {
    setReportMsg(msg);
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
          Back to Plans
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-4">
      <div
        className={`nc-card-elevated flex h-[calc(100dvh-13rem)] flex-col lg:col-span-3 lg:h-[76vh] ${
          mobileTab === "members" ? "hidden lg:flex" : "flex"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0 flex-1">
            <Link
              to={`/plans/${chatData?.plan?.id}`}
              className="block truncate text-sm font-bold text-white hover:text-violet-300 sm:text-base"
            >
              {chatData?.plan?.title || "Group Chat"}
            </Link>
            <div className="truncate text-[11px] text-slate-400 sm:text-xs">
              {chatData?.plan?.event_date} · {chatData?.plan?.start_time} ·{" "}
              {chatData?.plan?.meeting_area}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileTab("members")}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-slate-200 lg:hidden"
            >
              <Users className="h-3.5 w-3.5 text-violet-400" />
              {chatData?.members?.length || 0}
            </button>
            <div className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1">
              <LivePulse
                label={connected ? "Live" : "Syncing"}
                color={connected ? "emerald" : "violet"}
              />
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
                    className="mx-auto max-w-md rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-center text-xs text-violet-200"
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
                        ? "bg-gradient-to-r from-violet-600 via-fuchsia-600 to-blue-600 text-white"
                        : "border border-white/10 bg-[#070B19]/95 text-slate-100"
                    }`}
                  >
                    {!mine && (
                      <div className="mb-1 flex items-center justify-between gap-3 text-[11px] font-bold text-violet-300">
                        <span className="truncate">{m.sender?.full_name || "Member"}</span>
                        <span className="flex shrink-0 gap-2">
                          <button
                            onClick={() => reportMessage(m)}
                            title="Report"
                            className="p-0.5 text-amber-300 hover:scale-110"
                          >
                            <Flag className="h-3.5 w-3.5" />
                          </button>
                          {m.sender_id && (
                            <button
                              onClick={() => blockSender(m.sender_id)}
                              title="Block"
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
                  <span className="mt-1 text-[10px] text-slate-500">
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

        {notice && <div className="px-4 pb-2 text-xs text-emerald-300">{notice}</div>}
        {error && <div className="px-4 pb-2 text-xs text-rose-300">{error}</div>}

        <form onSubmit={sendMessage} className="flex gap-2 border-t border-white/10 p-3 sm:p-4">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Message your verified group..."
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

      {/* Member List Sidebar (Always visible on lg+, toggled on mobile) */}
      <div
        className={`nc-card h-[calc(100dvh-13rem)] overflow-y-auto p-5 lg:block lg:h-[76vh] ${
          mobileTab === "members" ? "block" : "hidden"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Users className="h-4 w-4 text-violet-400" />
            Members ({chatData?.members?.length || 0})
          </div>
          <button
            type="button"
            onClick={() => setMobileTab("chat")}
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-semibold text-violet-300 lg:hidden"
          >
            Back to Chat
          </button>
        </div>
        <div className="mt-4 space-y-2.5">
          {chatData?.members?.map((m: any) => (
            <div key={m.id} className="rounded-xl border border-white/10 bg-black/30 p-3 text-xs">
              <div className="font-bold text-white">{m.user?.full_name}</div>
              <div className="text-[11px] text-emerald-300">{m.user?.verification_badge}</div>
            </div>
          ))}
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
