"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import RiskBadge from "../components/RiskBadge";
import RiskScore from "../components/RiskScore";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const fmtAmt = (n) => `Rs ${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const fmtDate = (iso) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const FILTERS = ["all", "fraud", "suspicious", "safe"];

function isStatementRow(txn) {
  return String(txn?.txn_id || "").startsWith("STMT");
}

function formatPartyLabel(txn, value) {
  if (!isStatementRow(txn)) {
    return value || "-";
  }

  const transactionType = String(txn?.transaction_type || "");
  if (transactionType === "PAYMENT") {
    return value === txn.sender_upi ? "Statement Account" : (value || "Counterparty");
  }
  if (transactionType === "REFUND") {
    return value === txn.receiver_upi ? "Statement Account" : (value || "Counterparty");
  }
  if (!value) return "Statement Entry";
  if (value === "statement-account@account") return "Statement Account";
  if (value.endsWith("@account") && value.startsWith("statement-")) return "Statement Account";
  if (String(value).includes("@PayGuard")) return "Statement Account";
  return value;
}

function formatStatementSource(txn) {
  if (!isStatementRow(txn)) {
    return txn.sender_upi || txn.sender || "-";
  }
  return "Statement Account";
}

function formatStatementCounterparty(txn) {
  if (!isStatementRow(txn)) {
    return txn.receiver_upi || txn.receiver || "-";
  }

  const transactionType = String(txn?.transaction_type || "");
  if (transactionType === "PAYMENT") {
    return formatPartyLabel(txn, txn.receiver_upi || txn.description || "Statement Counterparty");
  }
  if (transactionType === "REFUND") {
    return formatPartyLabel(txn, txn.sender_upi || txn.description || "Statement Counterparty");
  }
  return txn.description || "Statement Entry";
}

const AreaTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-3 text-xs shadow-lg">
      <div className="text-[var(--success)]">
        Safe: <span className="font-semibold text-[var(--foreground)]">{payload[0]?.value}</span>
      </div>
      <div className="text-[var(--warning)]">
        Suspicious: <span className="font-semibold text-[var(--foreground)]">{payload[1]?.value}</span>
      </div>
      <div className="text-[var(--danger)]">
        Fraud: <span className="font-semibold text-[var(--foreground)]">{payload[2]?.value}</span>
      </div>
    </div>
  );
};

export default function AnalysisPage({ transactions, stats }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("time");
  const [selected, setSelected] = useState(null);
  const selectedPanelRef = useRef(null);

  const filtered = useMemo(() => {
    let list = [...transactions];
    if (filter !== "all") {
      list = list.filter((t) => (t.status || (t.is_fraud ? "fraud" : "safe")) === filter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          (t.sender_upi || t.sender || "").toLowerCase().includes(q) ||
          (t.receiver_upi || t.receiver || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          String(t.txn_id || t.id || "").toLowerCase().includes(q),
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
  const avgRisk =
    transactions.length > 0
      ? ((transactions.reduce((sum, t) => sum + (t.risk_score ?? 0), 0) / transactions.length) * 100).toFixed(1)
      : "0.0";
  const selectedTxn = useMemo(
    () => transactions.find((t) => (t.txn_id || t.id) === selected) || null,
    [transactions, selected],
  );
  const selectedStatus = selectedTxn
    ? selectedTxn.status || (selectedTxn.is_fraud ? "fraud" : "safe")
    : null;

  useEffect(() => {
    if (selectedTxn && selectedPanelRef.current) {
      selectedPanelRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [selectedTxn]);

  return (
    <div className="mx-auto max-w-7xl space-y-10 p-8 animate-fade-in">
      <div className="text-center">
        <div className="section-label">
          <span />
          <span className="section-label-text">Deep Analysis</span>
          <span />
        </div>
        <h2
          className="mb-3 text-4xl font-serif font-semibold text-[var(--foreground)]"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Transaction Analysis
        </h2>
        <p className="text-base text-[var(--muted-foreground)]">Deep-dive into fraud patterns and risk signals</p>
      </div>

      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {[
          {
            label: "Analyzed",
            value: transactions.length.toLocaleString(),
            color: "text-[var(--accent)]",
            bg: "bg-[var(--muted)]",
            border: "border-[var(--border)]",
          },
          {
            label: "Fraud Rate",
            value: `${fraudPct}%`,
            color: "text-[var(--danger)]",
            bg: "bg-[var(--danger-muted)]",
            border: "border-[var(--danger)]",
          },
          {
            label: "Avg Risk Score",
            value: `${avgRisk}%`,
            color: "text-[var(--warning)]",
            bg: "bg-[var(--warning-muted)]",
            border: "border-[var(--warning)]",
          },
          {
            label: "Fraud Exposure",
            value: fmtAmt(stats?.total_fraud_amount || 0),
            color: "text-[var(--accent)]",
            bg: "bg-[var(--muted)]",
            border: "border-[var(--border)]",
          },
        ].map((metric) => (
          <div key={metric.label} className={`${metric.bg} ${metric.border} rounded-lg border p-5`}>
            <p className="small-caps mb-2 text-[var(--muted-foreground)]">{metric.label}</p>
            <p
              className={`text-2xl font-serif font-semibold ${metric.color}`}
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm">
        <div className="mb-6 flex items-center justify-between border-b border-[var(--border)] pb-4">
          <div>
            <h3
              className="text-lg font-serif font-semibold text-[var(--foreground)]"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Activity Trend
            </h3>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">Transaction volume over time</p>
          </div>
          <div className="flex items-center gap-5">
            {[["bg-[var(--success)]", "Safe"], ["bg-[var(--warning)]", "Suspicious"], ["bg-[var(--danger)]", "Fraud"]].map(
              ([colorClass, label]) => (
                <div key={label} className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                  <span className={`h-2 w-2 rounded-full ${colorClass}`} />
                  {label}
                </div>
              ),
            )}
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

      <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card)] shadow-sm">
        {selectedTxn ? (
          <div
            ref={selectedPanelRef}
            className="border-b border-[var(--border)] bg-[var(--muted)] px-6 py-6 animate-fade-in"
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="small-caps mb-2 text-[var(--muted-foreground)]">Selected Transaction</p>
                <h4
                  className="text-xl font-serif font-semibold text-[var(--foreground)]"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {String(selectedTxn.txn_id || selectedTxn.id)}
                </h4>
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                  {selectedTxn.description || "Detailed risk and routing view for the selected transaction."}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="self-start rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
              >
                Close detail
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <span className="small-caps text-[var(--muted-foreground)]">Risk Score</span>
                <div className="mt-3">
                  <RiskScore score={selectedTxn.risk_score ?? 0} size="sm" />
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <span className="small-caps text-[var(--muted-foreground)]">Amount</span>
                <p
                  className="mt-3 text-2xl font-serif font-semibold text-[var(--foreground)]"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  {fmtAmt(selectedTxn.amount)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <span className="small-caps text-[var(--muted-foreground)]">Sender</span>
                <p className="mt-3 break-all text-sm font-medium text-[var(--foreground)]">{formatStatementSource(selectedTxn)}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <span className="small-caps text-[var(--muted-foreground)]">Receiver</span>
                <p className="mt-3 break-all text-sm font-medium text-[var(--foreground)]">
                  {formatStatementCounterparty(selectedTxn)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <span className="small-caps text-[var(--muted-foreground)]">Timestamp</span>
                <p className="mt-3 text-sm font-medium text-[var(--foreground)]">{fmtDate(selectedTxn.timestamp)}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <span className="small-caps text-[var(--muted-foreground)]">Status</span>
                <div className="mt-3">
                  <RiskBadge status={selectedStatus} />
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
                <span className="small-caps text-[var(--muted-foreground)]">City</span>
                <p className="mt-3 text-sm font-medium text-[var(--foreground)]">{selectedTxn.city || "-"}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 md:col-span-2 xl:col-span-1">
                <span className="small-caps text-[var(--muted-foreground)]">Narration</span>
                <p className="mt-3 text-sm font-medium text-[var(--foreground)]">
                  {selectedTxn.description || "No narration available"}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border)] bg-[var(--muted)] px-6 py-5">
          <div className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] p-1">
            {FILTERS.map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`touch-manipulation rounded-md px-4 py-2 text-xs font-semibold capitalize transition-all duration-200 ${
                  filter === item
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-2.5">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--muted-foreground)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search by UPI ID, narration, or transaction"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm text-[var(--foreground)] outline-none placeholder-[var(--muted-foreground)]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input-field cursor-pointer px-4 py-2.5 text-sm text-[var(--foreground)]"
          >
            <option value="time">Sort: Latest</option>
            <option value="amount">Sort: Amount</option>
            <option value="risk">Sort: Risk Score</option>
          </select>

          <span className="ml-auto text-xs font-medium text-[var(--muted-foreground)]">{filtered.length} results</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                {["Date & Time", "Transaction ID", "Sender", "Receiver", "Amount", "Status", "Risk Score"].map((heading) => (
                  <th key={heading} className="px-6 py-3 text-left small-caps text-[var(--muted-foreground)]">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-20 text-center text-sm text-[var(--muted-foreground)]">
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
                      className={`cursor-pointer border-b border-[var(--border)] transition-all duration-200 ${
                        isSelected ? "bg-[var(--muted)]" : "hover:bg-[var(--muted)]"
                      }`}
                    >
                      <td className="whitespace-nowrap px-6 py-4">
                        <span className="text-xs text-[var(--muted-foreground)]">{fmtDate(txn.timestamp)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs text-[var(--muted-foreground)]">{String(id).slice(0, 14)}...</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="block max-w-[140px] truncate text-sm text-[var(--foreground)]">
                          {formatStatementSource(txn)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="block max-w-[180px] truncate text-sm text-[var(--muted-foreground)]">
                          {formatStatementCounterparty(txn)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <span
                          className={`text-base font-serif font-semibold ${
                            status === "fraud"
                              ? "text-[var(--danger)]"
                              : status === "suspicious"
                                ? "text-[var(--warning)]"
                                : "text-[var(--success)]"
                          }`}
                          style={{ fontFamily: "var(--font-serif)" }}
                        >
                          {fmtAmt(txn.amount)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <RiskBadge status={status} />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-[var(--border)]">
                            <div
                              className={`risk-bar h-full rounded-full ${
                                risk > 0.75
                                  ? "bg-[var(--danger)]"
                                  : risk > 0.5
                                    ? "bg-[var(--warning)]"
                                    : "bg-[var(--success)]"
                              }`}
                              style={{ width: `${risk * 100}%` }}
                            />
                          </div>
                          <span
                            className={`text-xs font-semibold ${
                              risk > 0.75
                                ? "text-[var(--danger)]"
                                : risk > 0.5
                                  ? "text-[var(--warning)]"
                                  : "text-[var(--success)]"
                            }`}
                          >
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
      </div>
    </div>
  );
}
