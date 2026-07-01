import { useState, useEffect, useRef, useCallback } from "react";
import { Search, Send, Loader2, MessageSquare } from "lucide-react";
import { getConversations, getMessages, sendSingleMessage } from "../services/api";
import { useSocket } from "../context/SocketContext";
import MessageBubble from "../components/MessageBubble";

const formatRelativeTime = (ts) => {
  if (!ts) return "";
  const now = Date.now();
  const diff = now - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return new Date(ts).toLocaleDateString([], { month: "short", day: "numeric" });
};

const LABELS = {
  none: { color: "bg-slate-200", text: "—" },
  interested: { color: "bg-wa-green/20 text-wa-green", text: "Interested" },
  follow_up: { color: "bg-yellow-100 text-yellow-700", text: "Follow Up" },
  converted: { color: "bg-blue-100 text-blue-700", text: "Converted" },
  not_interested: { color: "bg-red-100 text-red-700", text: "Not Interested" },
};

export default function Chats() {
  const { socket } = useSocket();
  const [conversations, setConversations] = useState([]);
  const [selectedPhone, setSelectedPhone] = useState(null);
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [msgInput, setMsgInput] = useState("");
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await getConversations({ search });
      setConversations(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingConvs(false);
    }
  }, [search]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedPhone) return;
    const load = async () => {
      setLoadingMsgs(true);
      try {
        const res = await getMessages(selectedPhone);
        setMessages(res.data.messages);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingMsgs(false);
      }
    };
    load();
    inputRef.current?.focus();
  }, [selectedPhone]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Real-time updates
  useEffect(() => {
    if (!socket) return;

    socket.on("new_message", (msg) => {
      // Update conversations list
      loadConversations();

      // Update open chat
      if (msg.phone === selectedPhone) {
        setMessages((prev) => [...prev, msg]);
      }
    });

    socket.on("status_update", ({ messageId, status }) => {
      setMessages((prev) =>
        prev.map((m) => (m.messageId === messageId ? { ...m, status } : m))
      );
    });

    return () => {
      socket.off("new_message");
      socket.off("status_update");
    };
  }, [socket, selectedPhone, loadConversations]);

  const handleSend = async () => {
    if (!msgInput.trim() || !selectedPhone || sending) return;
    const text = msgInput.trim();
    setMsgInput("");
    setSending(true);

    try {
      await sendSingleMessage({ phone: selectedPhone, message: text, type: "text" });
    } catch (err) {
      alert(err.response?.data?.error || "Failed to send");
      setMsgInput(text);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const selectedConv = conversations.find((c) => c.phone === selectedPhone);

  return (
    <div className="h-full flex overflow-hidden">
      {/* Conversations list */}
      <div className="w-72 border-r border-surface-border flex flex-col bg-white overflow-hidden shrink-0 shadow-sm">
        {/* Search */}
        <div className="p-3 border-b border-surface-border">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contacts..."
              className="input pl-8 text-xs"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loadingConvs ? (
            Array(6).fill(0).map((_, i) => (
              <div key={i} className="px-4 py-3 border-b border-surface-border/50 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#F3FAF4] shrink-0" />
                  <div className="flex-1">
                    <div className="h-3 bg-[#F3FAF4] rounded w-24 mb-2" />
                    <div className="h-2.5 bg-[#F3FAF4] rounded w-36" />
                  </div>
                </div>
              </div>
            ))
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-slate-500 text-xs">
              No conversations yet.
            </div>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.phone}
                onClick={() => setSelectedPhone(conv.phone)}
                className={`w-full text-left px-4 py-3 border-b border-surface-border/50 hover:bg-surface-hover/60 transition-colors ${
                  selectedPhone === conv.phone ? "bg-wa-green/8 border-l-2 border-l-wa-green" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-surface-hover flex items-center justify-center shrink-0 text-sm font-semibold text-wa-green">
                    {(conv.name || conv.phone)[0].toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-900 text-xs font-medium truncate">{conv.name}</span>
                      <span className="text-slate-500 text-xs ml-2 shrink-0">
                        {formatRelativeTime(conv.lastTimestamp)}
                      </span>
                    </div>
                    <p className="text-slate-400 text-xs truncate mt-0.5">
                      {conv.lastDirection === "outgoing" ? "You: " : ""}
                      {conv.lastMessage}
                    </p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Chat window */}
      {selectedPhone ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Chat header */}
          <div className="h-14 px-5 border-b border-surface-border flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-surface-hover flex items-center justify-center text-sm font-semibold text-wa-green">
                {(selectedConv?.name || selectedPhone)[0].toUpperCase()}
              </div>
              <div>
                <p className="text-slate-900 text-sm font-medium">{selectedConv?.name || selectedPhone}</p>
                <p className="text-slate-500 text-xs font-mono">{selectedPhone}</p>
              </div>
            </div>
            {selectedConv?.label && selectedConv.label !== "none" && (
              <span className={`badge text-slate-900 ${LABELS[selectedConv.label]?.color || "bg-slate-600"}`}>
                {LABELS[selectedConv.label]?.text}
              </span>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4" style={{ background: "#EFF7EC" }}>
            {loadingMsgs ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 size={20} className="animate-spin text-slate-500" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-500 text-xs">
                <MessageSquare size={24} className="mb-2" />
                No messages yet
              </div>
            ) : (
              <div className="space-y-0.5">
                {messages.map((msg) => (
                  <MessageBubble key={msg._id} message={msg} />
                ))}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Input */}
          <div className="px-4 py-3 border-t border-surface-border bg-surface-card flex items-end gap-3">
            <textarea
              ref={inputRef}
              value={msgInput}
              onChange={(e) => setMsgInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message... (Enter to send)"
              rows={1}
              className="input resize-none flex-1 max-h-24"
              style={{ minHeight: 40 }}
            />
            <button
              onClick={handleSend}
              disabled={!msgInput.trim() || sending}
              className="btn-primary h-10 px-4 shrink-0 disabled:opacity-50"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-slate-500 flex-col gap-3">
          <MessageSquare size={32} className="text-slate-600" />
          <p className="text-sm">Select a conversation to start chatting</p>
        </div>
      )}
    </div>
  );
}
