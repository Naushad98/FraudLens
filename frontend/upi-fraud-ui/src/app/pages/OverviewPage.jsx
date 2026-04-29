"use client";
import StatCard from "../components/StatCard";
import RiskBadge from "../components/RiskBadge";

const fmtAmt = (n) => `Rs ${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const fmtTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const WORKSPACES = [
  {
    id: "banking",
    label: "Banking",
    text: "Accounts, balances, UPI IDs, and secure transfer tools.",
  },
  {
    id: "statement",
    label: "Statements",
    text: "Download account statements and export fraud reports from PayGuard.",
  },
  {
    id: "analysis",
    label: "Analysis",
    text: "Review flagged transactions and detailed risk patterns.",
  },
];

export default function OverviewPage({ transactions, stats, onRefresh, onNavigate }) {
  const fraudRate = stats?.fraud_rate?.toFixed(1) ?? "0.0";
  const alertRows = transactions
    .filter((txn) => txn.status === "fraud" || txn.status === "suspicious")
    .slice(0, 6);

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto animate-fade-in">
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="glass-panel rounded-[28px] p-7">
          <div className="section-label">
            <span />
            <span className="section-label-text">Overview</span>
            <span />
          </div>
          <h2
            className="mt-4 text-4xl font-semibold text-[var(--foreground)]"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Risk Overview Hub
          </h2>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--muted-foreground)]">
            This home screen stays compact. Move into banking, statements, and analysis
            without packing every action onto a single screen.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {WORKSPACES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate?.(item.id)}
                className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5 text-left transition-all hover:-translate-y-1 hover:shadow-hover"
              >
                <p className="small-caps text-[var(--accent)]">{item.label}</p>
                <p
                  className="mt-3 text-2xl font-semibold text-[var(--foreground)]"
                  style={{ fontFamily: "var(--font-serif)" }}
                >
                  Open {item.label}
                </p>
                <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
                  {item.text}
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-[28px] p-7">
          <p className="small-caps text-[var(--muted-foreground)]">Live Health</p>
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[var(--danger)]/25 bg-[var(--danger-muted)] p-5">
              <p className="small-caps text-[var(--danger)]">Fraud Rate</p>
              <p
                className="mt-2 text-3xl font-semibold text-[var(--danger)]"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                {fraudRate}%
              </p>
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                Current exposure across monitored transactions.
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="small-caps text-[var(--muted-foreground)]">Latest Risk Events</p>
                  <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                    {alertRows.length} active alerts in the latest feed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white transition-colors hover:bg-[var(--accent-secondary)]"
                >
                  Refresh
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Total Transactions"
          value={(stats?.total || 0).toLocaleString()}
          sub="Processed records"
          color="accent"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="14" rx="2" />
              <path d="M7 20h10" />
            </svg>
          }
        />
        <StatCard
          label="Fraud Detected"
          value={(stats?.fraud_count || 0).toLocaleString()}
          sub={`${fraudRate}% of total`}
          color="red"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2 2 20h20L12 2Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          }
        />
        <StatCard
          label="Suspicious"
          value={(stats?.suspicious_count || 0).toLocaleString()}
          sub="Needs manual review"
          color="amber"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v4" />
              <path d="M12 16h.01" />
            </svg>
          }
        />
        <StatCard
          label="Safe Transactions"
          value={(stats?.safe_count || 0).toLocaleString()}
          sub="Passed the checks"
          color="green"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m5 13 4 4L19 7" />
            </svg>
          }
        />
        <StatCard
          label="Fraud Exposure"
          value={fmtAmt(stats?.total_fraud_amount || 0)}
          sub="Flagged amount"
          color="accent"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2v20" />
              <path d="M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H7" />
            </svg>
          }
        />
      </div>

      <section className="glass-panel rounded-[28px] p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="small-caps text-[var(--muted-foreground)]">Alert Queue</p>
            <h3
              className="mt-2 text-2xl font-semibold text-[var(--foreground)]"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Recent high-risk activity
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.("analysis")}
            className="rounded-full border border-[var(--border)] bg-[var(--card)] px-5 py-3 text-xs font-bold uppercase tracking-[0.22em] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
          >
            Open Analysis
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {alertRows.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-5 py-8 text-center text-sm text-[var(--muted-foreground)]">
              No fraud or suspicious transactions yet. Refresh the live feed to review new activity.
            </div>
          ) : (
            alertRows.map((txn) => {
              const id = txn.txn_id || txn.id;
              return (
                <div
                  key={id}
                  className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <RiskBadge status={txn.status} />
                      <span className="text-xs font-mono text-[var(--muted-foreground)]">
                        {String(id).slice(0, 16)}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-[var(--foreground)]">
                      {txn.sender_upi || txn.sender} to {txn.receiver_upi || txn.receiver}
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {fmtTime(txn.timestamp)}
                    </p>
                  </div>

                  <div className="flex items-center gap-5">
                    <div>
                      <p className="small-caps text-[var(--muted-foreground)]">Amount</p>
                      <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">
                        {fmtAmt(txn.amount)}
                      </p>
                    </div>
                    <div>
                      <p className="small-caps text-[var(--muted-foreground)]">Risk</p>
                      <p className="mt-1 text-lg font-semibold text-[var(--accent)]">
                        {Math.round((txn.risk_score || 0) * 100)}%
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
