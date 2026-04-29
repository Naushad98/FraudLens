"use client";
import { useState, useMemo } from "react";
import RiskBadge from "../components/RiskBadge";
import RiskScore from "../components/RiskScore";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

const fmtAmt = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const fmtDate = (iso) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const FILTERS = ["all", "fraud", "suspicious", "safe"];

const AreaTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-3 shadow-lg text-xs">
      <div className="text-[var(--success)]">Safe: <span className="font-semibold text-[var(--foreground)]">{payload[0]?.value}</span></div>
      <div className="text-[var(--warning)]">Suspicious: <span className="font-semibold text-[var(--foreground)]">{payload[1]?.value}</span></div>
      <div className="text-[var(--danger)]">Fraud: <span className="font-semibold text-[var(--foreground)]">{payload[2]?.value}</span></div>
    </div>
  );
};

export default function AnalysisPage({ transactions, stats }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("time");
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    let list = [...transactions];
    if (filter !== "all") list = list.filter((t) => (t.status || (t.is_fraud ? "fraud" : "safe")) === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          (t.sender_upi || t.sender || "").toLowerCase().includes(q) ||
          (t.receiver_upi || t.receiver || "").toLowerCase().includes(q) ||
          String(t.txn_id || t.id || "").toLowerCase().includes(q)
      );
    }
    if (sortBy === "amount") list.sort((a, b) => b.amount - a.amount);
    else if (sortBy === "risk") list.sort((a, b) => (b.risk_score ?? 0) - (a.risk_score ?? 0));
    else list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return list;
  }, [transactions, filter, search, sortBy]);

  const trendData = useMemo(() => {
    const buckets = Array.from({ length: 12 }, (_, i) => ({ t: i, safe: 0, suspicious: 0, fraud: 0 }));
    transactions.forEach((t, i) => {
      const bucket = Math.floor((i / transactions.length) * 12);
      const status = t.status || (t.is_fraud ? "fraud" : "safe");
      if (buckets[bucket]) buckets[bucket][status] = (buckets[bucket][status] || 0) + 1;
    });
    return buckets;
  }, [transactions]);

  const fraudPct = stats?.total > 0 ? ((stats.fraud_count / stats.total) * 100).toFixed(1) : "0.0";
  const avgRisk = transactions.length > 0
    ? (transactions.reduce((s, t) => s + (t.risk_score ?? 0), 0) / transactions.length * 100).toFixed(1)
    : "0.0";

  return (
    <div className="p-8 space-y-10 max-w-7xl mx-auto animate-fade-in">
      {/* Page Header */}
      <div className="text-center">
        <div className="section-label">
          <span />
          <span className="section-label-text">Deep Analysis</span>
          <span />
        </div>
        <h2 className="text-4xl font-serif font-semibold text-[var(--foreground)] mb-3" style={{ fontFamily: 'var(--font-serif)' }}>
          Transaction Analysis
        </h2>
        <p className="text-base text-[var(--muted-foreground)]">Deep-dive into fraud patterns and risk signals</p>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { label: "Analyzed", value: transactions.length.toLocaleString(), color: "text-[var(--accent)]", bg: "bg-[var(--muted)]", border: "border-[var(--border)]" },
          { label: "Fraud Rate", value: `${fraudPct}%`, color: "text-[var(--danger)]", bg: "bg-[var(--danger-muted)]", border: "border-[var(--danger)]" },
          { label: "Avg Risk Score", value: `${avgRisk}%`, color: "text-[var(--warning)]", bg: "bg-[var(--warning-muted)]", border: "border-[var(--warning)]" },
          { label: "Fraud Exposure", value: fmtAmt(stats?.total_fraud_amount || 0), color: "text-[var(--accent)]", bg: "bg-[var(--muted)]", border: "border-[var(--border)]" },
        ].map((m) => (
          <div key={m.label} className={`${m.bg} border ${m.border} rounded-lg p-5`}>
            <p className="small-caps text-[var(--muted-foreground)] mb-2">{m.label}</p>
            <p className={`text-2xl font-serif font-semibold ${m.color}`} style={{ fontFamily: 'var(--font-serif)' }}>{m.value}</p>
          </div>
        ))}
      </div>

      {/* Trend Chart */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border)]">
          <div>
            <h3 className="text-lg font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>Activity Trend</h3>
            <p className="text-sm text-[var(--muted-foreground)] mt-1">Transaction volume over time</p>
          </div>
          <div className="flex items-center gap-5">
            {[["bg-[var(--success)]", "Safe"], ["bg-[var(--warning)]", "Suspicious"], ["bg-[var(--danger)]", "Fraud"]].map(([c, l]) => (
              <div key={l} className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                <span className={`w-2 h-2 rounded-full ${c}`} />{l}
              </div>
            ))}
          </div>
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData}>
              <defs>
                {[["gS", "#2D7A3E"], ["gA", "#C77700"], ["gF", "#B91C1C"]].map(([id, color]) => (
                  <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={color} stopOpacity={0.15} />
                    <stop offset="95%" stopColor={color} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis hide />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={32} />
              <Tooltip content={<AreaTip />} />
              <Area type="monotone" dataKey="safe" stroke="#2D7A3E" strokeWidth={2} fill="url(#gS)" dot={false} />
              <Area type="monotone" dataKey="suspicious" stroke="#C77700" strokeWidth={2} fill="url(#gA)" dot={false} />
              <Area type="monotone" dataKey="fraud" stroke="#B91C1C" strokeWidth={2} fill="url(#gF)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filters + Table */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg overflow-hidden shadow-sm">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-4 px-6 py-5 border-b border-[var(--border)] bg-[var(--muted)]">
          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-[var(--card)] rounded-lg p-1 border border-[var(--border)]">
            {FILTERS.map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-md text-xs font-semibold capitalize transition-all duration-200 touch-manipulation ${
                  filter === f
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="flex items-center gap-2 bg-[var(--card)] border border-[var(--border)] rounded-lg px-4 py-2.5 flex-1 min-w-[200px]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--muted-foreground)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              type="text"
              placeholder="Search by UPI ID or transaction…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent text-sm text-[var(--foreground)] placeholder-[var(--muted-foreground)] outline-none w-full"
            />
          </div>

          {/* Sort */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input-field px-4 py-2.5 text-sm text-[var(--foreground)] cursor-pointer"
          >
            <option value="time">Sort: Latest</option>
            <option value="amount">Sort: Amount</option>
            <option value="risk">Sort: Risk Score</option>
          </select>

          <span className="ml-auto text-xs text-[var(--muted-foreground)] font-medium">{filtered.length} results</span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                {["Date & Time", "Transaction ID", "Sender", "Receiver", "Amount", "Status", "Risk Score"].map((h) => (
                  <th key={h} className="px-6 py-3 text-left small-caps text-[var(--muted-foreground)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center text-[var(--muted-foreground)] text-sm">
                    No transactions match your filters.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 50).map((txn) => {
                  const id = txn.txn_id || txn.id;
                  const status = txn.status || (txn.is_fraud ? "fraud" : "safe");
                  const risk = txn.risk_score ?? 0;
                  const isSelected = selected === id;
                  return (
                    <tr
                      key={id}
                      onClick={() => setSelected(isSelected ? null : id)}
                      className={`border-b border-[var(--border)] cursor-pointer transition-all duration-200 ${
                        isSelected ? "bg-[var(--muted)]" : "hover:bg-[var(--muted)]"
                      }`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-xs text-[var(--muted-foreground)]">{fmtDate(txn.timestamp)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs text-[var(--muted-foreground)] font-mono">{String(id).slice(0, 14)}…</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-[var(--foreground)] truncate block max-w-[140px]">{txn.sender_upi || txn.sender}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm text-[var(--muted-foreground)] truncate block max-w-[140px]">{txn.receiver_upi || txn.receiver}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`text-base font-serif font-semibold ${
                          status === "fraud" ? "text-[var(--danger)]" : status === "suspicious" ? "text-[var(--warning)]" : "text-[var(--success)]"
                        }`} style={{ fontFamily: 'var(--font-serif)' }}>
                          {fmtAmt(txn.amount)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <RiskBadge status={status} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-20 h-2 bg-[var(--border)] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full risk-bar ${
                                risk > 0.75 ? "bg-[var(--danger)]" : risk > 0.5 ? "bg-[var(--warning)]" : "bg-[var(--success)]"
                              }`}
                              style={{ width: `${risk * 100}%` }}
                            />
                          </div>
                          <span className={`text-xs font-semibold ${
                            risk > 0.75 ? "text-[var(--danger)]" : risk > 0.5 ? "text-[var(--warning)]" : "text-[var(--success)]"
                          }`}>
                            {Math.round(risk * 100)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Detail Panel */}
        {selected && (() => {
          const txn = transactions.find((t) => (t.txn_id || t.id) === selected);
          if (!txn) return null;
          const status = txn.status || (txn.is_fraud ? "fraud" : "safe");
          return (
            <div className="border-t border-[var(--border)] p-6 bg-[var(--muted)] animate-fade-in">
              <div className="flex items-start justify-between mb-6">
                <h4 className="text-base font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>Transaction Detail</h4>
                <button onClick={() => setSelected(null)} className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors touch-manipulation">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="flex flex-col gap-2">
                  <span className="small-caps text-[var(--muted-foreground)]">Risk Score</span>
                  <RiskScore score={txn.risk_score ?? 0} size="sm" />
                </div>
                {[
                  ["Amount", fmtAmt(txn.amount)],
                  ["Sender", txn.sender_upi || txn.sender],
                  ["Receiver", txn.receiver_upi || txn.receiver],
                  ["City", txn.city || "—"],
                  ["Timestamp", fmtDate(txn.timestamp)],
                  ["Status", <RiskBadge key="b" status={status} />],
                ].map(([label, val]) => (
                  <div key={label} className="flex flex-col gap-2">
                    <span className="small-caps text-[var(--muted-foreground)]">{label}</span>
                    <span className="text-sm text-[var(--foreground)] font-medium">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
