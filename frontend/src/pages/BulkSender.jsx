import { useState, useEffect, useRef } from "react";
import {
  Upload,
  Send,
  X,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { uploadContacts, getContacts, getTemplates, sendBulkMessages } from "../services/api";
import { useSocket } from "../context/SocketContext";

const LABELS = [
  { value: "all", label: "All Contacts" },
  { value: "interested", label: "Interested" },
  { value: "follow_up", label: "Follow Up" },
  { value: "converted", label: "Converted" },
  { value: "not_interested", label: "Not Interested" },
];

export default function BulkSender() {
  const { socket } = useSocket();
  const [contacts, setContacts] = useState([]);
  const [selectedPhones, setSelectedPhones] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [msgType, setMsgType] = useState("template");
  const [freeText, setFreeText] = useState("");
  const [filterLabel, setFilterLabel] = useState("all");
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const [loadingContacts, setLoadingContacts] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    loadContacts();
    loadTemplates();
  }, [filterLabel]);

  useEffect(() => {
    if (!socket) return;
    socket.on("campaign_progress", (data) => {
      setProgress(data);
    });
    socket.on("campaign_complete", (data) => {
      setSending(false);
      setProgress(null);
      setError("");
      alert(`Campaign complete! Sent: ${data.sentCount}, Failed: ${data.failedCount}`);
    });
    return () => {
      socket.off("campaign_progress");
      socket.off("campaign_complete");
    };
  }, [socket]);

  const loadContacts = async () => {
    setLoadingContacts(true);
    try {
      const res = await getContacts({ label: filterLabel, limit: 500 });
      setContacts(res.data.contacts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingContacts(false);
    }
  };

  const loadTemplates = async () => {
    try {
      const res = await getTemplates();
      setTemplates(res.data?.data || []);
    } catch (err) {
      // Templates might not be available if Meta creds not set
      console.warn("Templates not available:", err.message);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setUploadResult(null);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await uploadContacts(fd);
      setUploadResult(res.data);
      loadContacts();
    } catch (err) {
      setError(err.response?.data?.error || "Upload failed");
    } finally {
      setUploading(false);
      fileRef.current.value = "";
    }
  };

  const toggleSelect = (phone) => {
    setSelectedPhones((prev) =>
      prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]
    );
  };

  const selectAll = () => {
    if (selectedPhones.length === contacts.length) {
      setSelectedPhones([]);
    } else {
      setSelectedPhones(contacts.map((c) => c.phone));
    }
  };

  const handleSend = async () => {
    if (selectedPhones.length === 0) return setError("Select at least one contact");
    if (msgType === "template" && !selectedTemplate) return setError("Select a template");
    if (msgType === "text" && !freeText.trim()) return setError("Enter a message");

    setError("");
    setSending(true);

    try {
      await sendBulkMessages({
        phones: selectedPhones,
        templateName: msgType === "template" ? selectedTemplate : undefined,
        message: msgType === "text" ? freeText : undefined,
        campaignName: campaignName || `Campaign ${new Date().toLocaleDateString()}`,
        type: msgType,
      });
    } catch (err) {
      setError(err.response?.data?.error || "Failed to start campaign");
      setSending(false);
    }
  };

  return (
    <div className="h-full flex overflow-hidden">
      {/* Left: Contacts */}
      <div className="flex-1 flex flex-col border-r border-surface-border overflow-hidden bg-white">
        {/* Header */}
        <div className="p-4 border-b border-surface-border flex items-center justify-between gap-3 flex-wrap bg-white">
          <div>
            <h1 className="text-sm font-bold text-slate-900">Bulk Send</h1>
            <p className="text-xs text-slate-500">{contacts.length} contacts loaded</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Label filter */}
            <div className="relative">
              <select
                value={filterLabel}
                onChange={(e) => setFilterLabel(e.target.value)}
                className="input pr-8 appearance-none cursor-pointer text-xs"
                style={{ width: 130 }}
              >
                {LABELS.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
            {/* Upload */}
            <button
              onClick={() => fileRef.current.click()}
              className="btn-primary"
              disabled={uploading}
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              Upload CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv" onChange={handleUpload} className="hidden" />
          </div>
        </div>

        {/* Upload result */}
        {uploadResult && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-wa-green/10 border border-wa-green/20 flex items-center gap-2">
            <CheckCircle size={14} className="text-wa-green" />
            <span className="text-xs text-wa-green">
              Added {uploadResult.added} contacts • {uploadResult.skipped} skipped
            </span>
            <button onClick={() => setUploadResult(null)} className="ml-auto text-slate-500 hover:text-wa-green">
              <X size={12} />
            </button>
          </div>
        )}

        {/* Contacts Table */}
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[#F3FAF4] border-b border-surface-border">
              <tr>
                <th className="px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectedPhones.length === contacts.length && contacts.length > 0}
                    onChange={selectAll}
                    className="rounded"
                  />
                </th>
                <th className="px-4 py-3 text-left text-slate-400 font-medium text-xs">Name</th>
                <th className="px-4 py-3 text-left text-slate-400 font-medium text-xs">Phone</th>
                <th className="px-4 py-3 text-left text-slate-400 font-medium text-xs">Label</th>
              </tr>
            </thead>
            <tbody>
              {loadingContacts ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-surface-border/50">
                    <td className="px-4 py-3" colSpan={4}>
                      <div className="h-4 bg-[#F3FAF4] rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500 text-xs">
                    No contacts. Upload a CSV to get started.
                  </td>
                </tr>
              ) : (
                contacts.map((c) => (
                  <tr
                    key={c._id}
                    onClick={() => toggleSelect(c.phone)}
                    className={`border-b border-surface-border/50 cursor-pointer hover:bg-[#F3FAF4] transition-colors ${
                      selectedPhones.includes(c.phone) ? "bg-wa-green/5" : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedPhones.includes(c.phone)}
                        onChange={() => toggleSelect(c.phone)}
                        onClick={(e) => e.stopPropagation()}
                        className="rounded"
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-900 text-xs">{c.name}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs font-mono">{c.phone}</td>
                    <td className="px-4 py-3">
                      {c.label !== "none" && (
                        <span className="badge bg-[#F3FAF4] text-slate-600 text-xs">{c.label.replace("_", " ")}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Selection count */}
        {selectedPhones.length > 0 && (
          <div className="px-4 py-2 border-t border-surface-border bg-white">
            <p className="text-xs text-wa-green">{selectedPhones.length} contacts selected</p>
          </div>
        )}
      </div>

      {/* Right: Compose */}
      <div className="w-80 flex flex-col bg-white overflow-y-auto p-5 gap-5 shadow-sm rounded-3xl">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Compose Campaign</h2>

          {/* Campaign name */}
          <div className="mb-4">
            <label className="block text-xs text-slate-400 mb-1.5">Campaign Name</label>
            <input
              value={campaignName}
              onChange={(e) => setCampaignName(e.target.value)}
              placeholder="e.g. July Promo"
              className="input"
            />
          </div>

          {/* Message type */}
          <div className="mb-4">
            <label className="block text-xs text-slate-400 mb-1.5">Message Type</label>
            <div className="flex rounded-lg overflow-hidden border border-surface-border">
              {["template", "text"].map((t) => (
                <button
                  key={t}
                  onClick={() => setMsgType(t)}
                  className={`flex-1 py-2 text-xs font-medium transition-colors ${
                    msgType === t
                      ? "bg-wa-green text-slate-900"
                      : "text-slate-600 hover:text-wa-green hover:bg-wa-green/10"
                  }`}
                >
                  {t === "template" ? "Template" : "Free Text"}
                </button>
              ))}
            </div>
          </div>

          {/* Template picker */}
          {msgType === "template" && (
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1.5">Template</label>
              {templates.length > 0 ? (
                <div className="relative">
                  <select
                    value={selectedTemplate}
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                    className="input appearance-none pr-8"
                  >
                    <option value="">Select template...</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.name}>{t.name}</option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              ) : (
                <div>
                  <input
                    value={selectedTemplate}
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                    placeholder="Enter template name exactly"
                    className="input"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Enter the exact approved template name from Meta.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Free text */}
          {msgType === "text" && (
            <div className="mb-4">
              <label className="block text-xs text-slate-400 mb-1.5">Message</label>
              <textarea
                value={freeText}
                onChange={(e) => setFreeText(e.target.value)}
                placeholder="Type your message..."
                rows={5}
                className="input resize-none"
              />
              <p className="text-xs text-yellow-400/80 mt-1">
                ⚠ Free text only works for contacts who messaged you within 24 hrs.
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 mb-4">
              <AlertCircle size={14} className="text-red-400 shrink-0" />
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          {/* Progress */}
          {sending && progress && (
            <div className="mb-4 p-3 rounded-lg bg-surface-hover border border-surface-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-400">Sending...</span>
                <span className="text-xs text-wa-green">{progress.progress}%</span>
              </div>
              <div className="h-1.5 bg-surface-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-wa-green rounded-full transition-all duration-300"
                  style={{ width: `${progress.progress}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Last: {progress.phone} — {progress.status}
              </p>
            </div>
          )}

          {/* Send button */}
          <button
            onClick={handleSend}
            disabled={sending || selectedPhones.length === 0}
            className="btn-primary w-full justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {sending ? (
              <><Loader2 size={14} className="animate-spin" /> Sending...</>
            ) : (
              <><Send size={14} /> Send to {selectedPhones.length} contacts</>
            )}
          </button>
        </div>

        {/* Note */}
        <div className="mt-auto p-3 rounded-lg bg-[#F3FAF4] border border-surface-border">
          <p className="text-xs text-slate-500 leading-relaxed">
            <strong className="text-slate-400">CSV Format:</strong><br />
            Name,Phone<br />
            John,919876543210<br />
            Alice,919988877766
          </p>
        </div>
      </div>
    </div>
  );
}
