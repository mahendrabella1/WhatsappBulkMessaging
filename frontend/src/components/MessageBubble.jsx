import { Check, CheckCheck } from "lucide-react";

const StatusIcon = ({ status }) => {
  if (status === "read") return <CheckCheck size={12} className="text-wa-green" />;
  if (status === "delivered") return <CheckCheck size={12} className="text-slate-400" />;
  if (status === "sent") return <Check size={12} className="text-slate-500" />;
  if (status === "failed") return <span className="text-red-400 text-xs">!</span>;
  return null;
};

const formatTime = (ts) => {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export default function MessageBubble({ message }) {
  const isOutgoing = message.direction === "outgoing";

  return (
    <div className={`flex ${isOutgoing ? "justify-end" : "justify-start"} mb-1`}>
      <div
        className={`max-w-xs lg:max-w-sm px-3 py-2 rounded-2xl text-sm leading-relaxed ${
          isOutgoing
            ? "bg-wa-green/20 border border-wa-green/30 text-slate-900 rounded-br-sm"
            : "bg-surface-card border border-surface-border text-slate-900 rounded-bl-sm"
        }`}
      >
        <p className="break-words">{message.text}</p>
        <div className={`flex items-center gap-1 mt-1 ${isOutgoing ? "justify-end" : "justify-start"}`}>
          <span className="text-slate-500 text-xs">{formatTime(message.timestamp)}</span>
          {isOutgoing && <StatusIcon status={message.status} />}
        </div>
      </div>
    </div>
  );
}
