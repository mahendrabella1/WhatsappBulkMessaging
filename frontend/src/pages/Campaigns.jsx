import { useState, useEffect } from "react";
import { Megaphone, TrendingUp, CheckCheck, Eye, XCircle, Clock } from "lucide-react";
import { getCampaigns } from "../services/api";

const STATUS_STYLES = {
  completed: "bg-wa-green/10 text-wa-green",
  running: "bg-yellow-400/10 text-yellow-400",
  failed: "bg-red-400/10 text-red-400",
};

export default function Campaigns() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getCampaigns();
        setCampaigns(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mb-8">
        <h1 className="text-xl font-bold text-slate-900">Campaigns</h1>
        <p className="text-slate-500 text-sm mt-1">History of all bulk campaigns sent</p>
      </div>

      {loading ? (
        <div className="grid gap-4">
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="card p-5 animate-pulse">
              <div className="h-4 bg-surface-hover rounded w-48 mb-3" />
              <div className="grid grid-cols-4 gap-4">
                {Array(4).fill(0).map((_, j) => (
                  <div key={j} className="h-8 bg-surface-hover rounded" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="card p-12 text-center">
          <Megaphone size={32} className="text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 text-sm">No campaigns yet.</p>
          <p className="text-slate-500 text-xs mt-1">Send your first bulk campaign from the Bulk Send page.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {campaigns.map((c) => {
            const deliveryRate = c.sentCount > 0
              ? Math.round(((c.deliveredCount + c.readCount) / c.sentCount) * 100)
              : 0;

            return (
              <div key={c._id} className="card p-5">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-slate-900 font-semibold">{c.name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`badge ${STATUS_STYLES[c.status]}`}>{c.status}</span>
                      <span className="text-slate-500 text-xs">
                        {c.templateName ? `Template: ${c.templateName}` : "Free Text"}
                      </span>
                      <span className="text-slate-600 text-xs">·</span>
                      <span className="text-slate-500 text-xs flex items-center gap-1">
                        <Clock size={10} />
                        {new Date(c.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-wa-green font-bold text-lg">{deliveryRate}%</p>
                    <p className="text-slate-500 text-xs">delivery rate</p>
                  </div>
                </div>

                {/* Stats bar */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  {[
                    { icon: TrendingUp, label: "Total", value: c.totalContacts, color: "text-slate-300" },
                    { icon: TrendingUp, label: "Sent", value: c.sentCount, color: "text-blue-400" },
                    { icon: CheckCheck, label: "Delivered", value: c.deliveredCount, color: "text-wa-green" },
                    { icon: Eye, label: "Read", value: c.readCount, color: "text-cyan-400" },
                    { icon: XCircle, label: "Failed", value: c.failedCount, color: "text-red-400" },
                  ].map(({ icon: Icon, label, value, color }) => (
                    <div key={label} className="bg-surface-hover rounded-lg px-3 py-2">
                      <p className="text-slate-500 text-xs">{label}</p>
                      <p className={`text-lg font-bold ${color}`}>{value}</p>
                    </div>
                  ))}
                </div>

                {/* Progress bar */}
                {c.totalContacts > 0 && (
                  <div className="mt-4">
                    <div className="h-1 bg-surface-hover rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-wa-green rounded-full"
                        style={{ width: `${((c.deliveredCount + c.readCount) / c.totalContacts) * 100}%` }}
                      />
                      <div
                        className="h-full bg-cyan-400"
                        style={{ width: `${(c.readCount / c.totalContacts) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
