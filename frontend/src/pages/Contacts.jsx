import { useState, useEffect } from "react";
import { Search, Trash2, Tag, ChevronDown } from "lucide-react";
import { getContacts, updateContactLabel, deleteContact } from "../services/api";

const LABELS = [
  { value: "none", label: "No Label", color: "text-slate-400" },
  { value: "interested", label: "Interested", color: "text-wa-green" },
  { value: "follow_up", label: "Follow Up", color: "text-yellow-400" },
  { value: "converted", label: "Converted", color: "text-blue-400" },
  { value: "not_interested", label: "Not Interested", color: "text-red-400" },
];

const LABEL_COLORS = {
  none: "bg-slate-200 text-slate-600",
  interested: "bg-wa-green/20 text-wa-green",
  follow_up: "bg-yellow-300/20 text-yellow-700",
  converted: "bg-blue-200/20 text-blue-700",
  not_interested: "bg-red-200/20 text-red-700",
};

export default function Contacts() {
  const [contacts, setContacts] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [filterLabel, setFilterLabel] = useState("all");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const limit = 50;

  useEffect(() => {
    load();
  }, [search, filterLabel, page]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getContacts({ search, label: filterLabel, page, limit });
      setContacts(res.data.contacts);
      setTotal(res.data.total);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLabel = async (id, label) => {
    try {
      await updateContactLabel(id, label);
      setContacts((prev) =>
        prev.map((c) => (c._id === id ? { ...c, label } : c))
      );
    } catch (err) {
      alert("Failed to update label");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this contact?")) return;
    try {
      await deleteContact(id);
      setContacts((prev) => prev.filter((c) => c._id !== id));
      setTotal((t) => t - 1);
    } catch (err) {
      alert("Failed to delete");
    }
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="h-full overflow-y-auto p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Contacts</h1>
          <p className="text-slate-500 text-sm mt-1">{total} total contacts</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search name or phone..."
              className="input pl-8 w-52"
            />
          </div>
          {/* Label filter */}
          <div className="relative">
            <select
              value={filterLabel}
              onChange={(e) => { setFilterLabel(e.target.value); setPage(1); }}
              className="input appearance-none pr-8 w-36"
            >
              <option value="all">All Labels</option>
              {LABELS.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-border">
                <th className="text-left px-5 py-3 text-slate-400 font-medium text-xs">Name</th>
                <th className="text-left px-5 py-3 text-slate-400 font-medium text-xs">Phone</th>
                <th className="text-left px-5 py-3 text-slate-400 font-medium text-xs">Label</th>
                <th className="text-left px-5 py-3 text-slate-400 font-medium text-xs">Added</th>
                <th className="text-left px-5 py-3 text-slate-400 font-medium text-xs">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(8).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-surface-border/50">
                    {Array(5).fill(0).map((_, j) => (
                      <td key={j} className="px-5 py-3">
                        <div className="h-3 bg-[#F3FAF4] rounded animate-pulse w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-slate-500 text-sm">
                    No contacts found.
                  </td>
                </tr>
              ) : (
                contacts.map((c) => (
                  <tr key={c._id} className="border-b border-surface-border/50 hover:bg-[#F3FAF4] transition-colors">
                    <td className="px-5 py-3 text-slate-900 font-medium">{c.name}</td>
                    <td className="px-5 py-3 text-slate-400 font-mono text-xs">{c.phone}</td>
                    <td className="px-5 py-3">
                      <div className="relative inline-block">
                        <select
                          value={c.label || "none"}
                          onChange={(e) => handleLabel(c._id, e.target.value)}
                          className={`appearance-none text-xs font-medium px-2 py-1 rounded-full border-0 cursor-pointer outline-none ${LABEL_COLORS[c.label] || LABEL_COLORS.none}`}
                          style={{ background: "transparent" }}
                        >
                          {LABELS.map((l) => (
                            <option key={l.value} value={l.value}>{l.label}</option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-500 text-xs">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3">
                      <button
                        onClick={() => handleDelete(c._id)}
                        className="text-slate-500 hover:text-red-400 transition-colors p-1"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-surface-border flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Page {page} of {totalPages} · {total} contacts
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn-ghost text-xs disabled:opacity-40"
              >
                Prev
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="btn-ghost text-xs disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
