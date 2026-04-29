"use client";
import StatCard from "../components/StatCard";
import RiskBadge from "../components/RiskBadge";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const fmtAmt = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const fmtTime = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const PIE_COLORS = ["#2D7A3E", "#C77700", "#B91C1C"];

const CustomBarTip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-3 shadow-lg text-xs">
      <p className="text-[var(--muted-foreground)] mb-2 font-medium">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.fill }} />
          <span className="text-[var(--foreground)]">{p.name}: <span className="font-semibold">{p.value}</span></span>
        </div>
      ))}
    </div>
  );
};

const CustomPieTip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-3 shadow-lg text-xs">
      <p className="font-semibold text-[var(--foreground)]">{payload[0].name}</p>
      <p className="text-[var(--muted-foreground)]">{payload[0].value} transactions</p>
    </div>
  );
};

export default function DashboardPage({ transactions, stats, newIds, onRefresh }) {
  const fraudRate = stats?.fraud_rate?.toFixed(1) ?? "0.0";

  const barData = [
    { name: "Safe", value: stats?.safe_count || 0, fill: "#2D7A3E" },
    { name: "Suspicious", value: stats?.suspicious_count || 0, fill: "#C77700" },
    { name: "Fraud", value: stats?.fraud_count || 0, fill: "#B91C1C" },
  ];

  const pieData = [
    { name: "Safe", value: stats?.safe_count || 0 },
    { name: "Suspicious", value: stats?.suspicious_count || 0 },
    { name: "Fraud", value: stats?.fraud_count || 0 },
  ];

  return (
    <div className="p-8 space-y-10 max-w-7xl mx-auto animate-fade-in">
      {/* Page Header */}
      <div className="text-center">
        <div className="section-label">
          <span />
          <span className="section-label-text">Overview</span>
          <span />
        </div>
        <h2 className="text-4xl font-serif font-semibold text-[var(--foreground)] mb-3" style={{ fontFamily: 'var(--font-serif)' }}>
          Fraud Detection Dashboard
        </h2>
        <p className="text-base text-[var(--muted-foreground)]">Real-time monitoring and predictive analytics</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5">
        <StatCard
          label="Total Transactions"
          value={(stats?.total || 0).toLocaleString()}
          sub="All time records"
          color="cyan"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
          }
        />
        <StatCard
          label="Fraud Detected"
          value={(stats?.fraud_count || 0).toLocaleString()}
          sub={`${fraudRate}% fraud rate`}
          color="red"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          }
        />
        <StatCard
          label="Suspicious"
          value={(stats?.suspicious_count || 0).toLocaleString()}
          sub="Needs review"
          color="amber"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          }
        />
        <StatCard
          label="Safe Transactions"
          value={(stats?.safe_count || 0).toLocaleString()}
          sub="Verified clean"
          color="green"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
              <polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
          }
        />
        <StatCard
          label="Fraud Exposure"
          value={fmtAmt(stats?.total_fraud_amount || 0)}
          sub="Total at risk"
          color="accent"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
          }
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Bar Chart */}
        <div className="lg:col-span-2 bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border)]">
            <div>
              <h3 className="text-lg font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>Spending Analytics</h3>
              <p className="text-sm text-[var(--muted-foreground)] mt-1">Transaction distribution by status</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} barSize={56}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--muted-foreground)", fontFamily: "var(--font-sans)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "var(--muted-foreground)", fontFamily: "var(--font-sans)" }} axisLine={false} tickLine={false} width={40} />
                <Tooltip content={<CustomBarTip />} cursor={{ fill: "var(--muted)" }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {barData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 shadow-sm">
          <div className="mb-6 pb-4 border-b border-[var(--border)]">
            <h3 className="text-lg font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>Fraud vs Safe</h3>
            <p className="text-sm text-[var(--muted-foreground)] mt-1">Detection breakdown</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%" cy="45%"
                  innerRadius={56} outerRadius={76}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTip />} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  formatter={(v) => <span style={{ color: "var(--muted-foreground)", fontSize: "12px", fontFamily: "var(--font-sans)" }}>{v}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Transaction Table */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border)]">
          <div>
            <h3 className="text-lg font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>Live Transaction Feed</h3>
            <p className="text-sm text-[var(--muted-foreground)] mt-1">Most recent {transactions.length} transactions</p>
          </div>
          <button
            onClick={onRefresh}
            className="flex items-center gap-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--accent)] transition-colors font-medium touch-manipulation"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--muted)]">
                {["Time", "Transaction ID", "Sender → Receiver", "Amount", "Status", "Risk Score"].map((h) => (
                  <th key={h} className="px-6 py-3 text-left small-caps text-[var(--muted-foreground)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-20 text-center text-[var(--muted-foreground)] text-sm">
                    No transactions yet. Upload a statement or wait for live data.
                  </td>
                </tr>
              ) : (
                transactions.slice(0, 20).map((txn) => {
                  const id = txn.txn_id || txn.id;
                  const status = txn.status || (txn.is_fraud ? "fraud" : "safe");
                  const risk = txn.risk_score ?? 0;
                  const isNew = newIds?.has(id);
                  return (
                    <tr
                      key={id}
                      className={`border-b border-[var(--border)] transition-all duration-700 ${
                        isNew ? "bg-[var(--muted)]" : "hover:bg-[var(--muted)]"
                      }`}
                    >
                      <td className="px-6 py-4">
                        <span className="text-xs text-[var(--muted-foreground)] font-mono">{fmtTime(txn.timestamp)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs text-[var(--muted-foreground)] font-mono">{String(id).slice(0, 12)}…</span>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm text-[var(--foreground)] font-medium truncate max-w-[160px]">{txn.sender_upi || txn.sender}</p>
                        <p className="text-xs text-[var(--muted-foreground)] truncate max-w-[160px]">→ {txn.receiver_upi || txn.receiver}</p>
                      </td>
                      <td className="px-6 py-4">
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
      </div>
    </div>
  );
}
