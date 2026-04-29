"use client";

const NAV = [
  {
    id: "dashboard",
    label: "Overview",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10"/><path d="M7 12h10"/><path d="M7 16h6"/>
      </svg>
    ),
  },
  {
    id: "banking",
    label: "Banking",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
      </svg>
    ),
  },
  {
    id: "statement",
    label: "Statements",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 3h7l5 5v13H7z"/>
        <path d="M14 3v5h5"/>
        <path d="M10 13h6"/>
        <path d="M10 17h6"/>
      </svg>
    ),
  },
  {
    id: "analysis",
    label: "Transaction Analysis",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
      </svg>
    ),
  },
];

export default function Sidebar({ activePage, onNavigate, stats, connected, user }) {
  const fraudRate = stats?.fraud_rate?.toFixed(1) ?? "0.0";
  const userLabel = user?.full_name || user?.username || "PayGuard User";
  const primaryUpi = user?.username ? `${user.username}@PayGuard` : "UPI pending";

  return (
    <aside className="flex min-h-screen w-72 shrink-0 flex-col border-r border-[var(--border)] bg-[color:var(--card)]/96 shadow-[24px_0_80px_-48px_rgba(0,0,0,0.75)] backdrop-blur">
      <div className="px-6 py-8 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent)] shadow-sm">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-serif font-semibold tracking-tight text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>PayGuard</h1>
            <p className="text-[10px] font-medium text-[var(--muted-foreground)] small-caps">Secure Banking Workspace</p>
          </div>
        </div>
      </div>

      <div className="mx-4 mt-6 rounded-[24px] border border-[var(--border)] bg-[var(--muted)]/60 px-4 py-4">
        <p className="small-caps text-[var(--muted-foreground)]">Workspace</p>
        <h2 className="mt-3 text-lg font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
          {userLabel}
        </h2>
        <p className="mt-2 break-all font-mono text-xs text-[var(--muted-foreground)]">{primaryUpi}</p>

        <div className="mt-5 flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-3">
          <span className="small-caps text-[var(--muted-foreground)]">Live Feed</span>
          <div className="flex items-center gap-1.5">
            <div className={`relative h-2 w-2 rounded-full ${connected ? "bg-[var(--success)]" : "bg-[var(--warning)]"}`}>
              {connected && (
                <span className="absolute inset-0 rounded-full bg-[var(--success)] live-pulse" />
              )}
            </div>
            <span className={`text-[10px] font-semibold ${connected ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
              {connected ? "Online" : "Standby"}
            </span>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-6 space-y-1">
        <p className="mb-4 px-3 small-caps text-[var(--muted-foreground)]">Navigation</p>
        {NAV.map((item) => {
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`group flex w-full touch-manipulation items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium transition-all duration-200
                ${isActive
                  ? "border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] shadow-soft"
                  : "border border-transparent text-[var(--muted-foreground)] hover:border-[var(--border)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
            >
              <span className={`transition-colors ${isActive ? "text-[var(--accent)]" : "text-[var(--muted-foreground)] group-hover:text-[var(--foreground)]"}`}>
                {item.icon}
              </span>
              {item.label}
              {isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 pb-6 space-y-3">
        <div className="rule-line mb-4" />
        <p className="mb-4 px-1 small-caps text-[var(--muted-foreground)]">Quick Stats</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] p-3">
            <p className="small-caps text-[var(--muted-foreground)] mb-1">Total</p>
            <p className="text-lg font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>{(stats?.total || 0).toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-muted)] p-3">
            <p className="small-caps text-[var(--danger)] mb-1">Fraud</p>
            <p className="text-lg font-serif font-semibold text-[var(--danger)]" style={{ fontFamily: "var(--font-serif)" }}>{(stats?.fraud_count || 0).toLocaleString()}</p>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] p-3">
          <div className="flex justify-between items-center mb-2">
            <p className="small-caps text-[var(--muted-foreground)]">Fraud Rate</p>
            <p className="text-xs font-semibold text-[var(--danger)]">{fraudRate}%</p>
          </div>
          <div className="h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--danger)] rounded-full risk-bar"
              style={{ width: `${Math.min(parseFloat(fraudRate), 100)}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-4">
          <p className="small-caps text-[var(--muted-foreground)]">Focus</p>
          <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
            Move between banking, statements, and analysis from this sidebar without losing your session context.
          </p>
        </div>
      </div>
    </aside>
  );
}
