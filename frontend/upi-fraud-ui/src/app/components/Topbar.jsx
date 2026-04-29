"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export default function Topbar({
  user,
  theme,
  currentPageLabel,
  onToggleTheme,
  onToggleSidebar,
  onLogout,
  onOpenProfile,
  onOpenSecurity,
  onRefresh,
  refreshing,
  fraudAlerts,
}) {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const menuRef = useRef(null);
  const hasAlerts = fraudAlerts > 0;
  const userLabel = useMemo(() => {
    if (user?.full_name) return user.full_name;
    if (user?.username) return user.username;
    if (user?.email) return user.email.split("@")[0];
    return "Analyst";
  }, [user]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[color:var(--card)]/92 px-4 py-4 shadow-[0_18px_60px_-34px_rgba(15,23,42,0.45)] backdrop-blur md:px-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] transition-colors hover:bg-[var(--background)]"
            aria-label="Open sidebar"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M4 7h16" />
              <path d="M4 12h16" />
              <path d="M4 17h16" />
            </svg>
          </button>

          <div>
            <p className="small-caps text-[var(--muted-foreground)]">PayGuard</p>
            <h2
              className="mt-1 text-xl font-semibold text-[var(--foreground)]"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {currentPageLabel || "Overview"}
            </h2>
          </div>

          <div className="hidden rounded-full border border-[var(--border)] bg-[var(--muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--muted-foreground)] sm:inline-flex">
            Secure UPI Banking
          </div>

          {hasAlerts ? (
            <div className="flex items-center gap-3 rounded-xl border border-[var(--danger)]/25 bg-[var(--danger-muted)] px-4 py-2 animate-fade-in">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--danger)] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--danger)]" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--danger)]">
                {fraudAlerts} Active Threats
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-[var(--success)]/20 bg-[var(--success-muted)] px-4 py-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-50" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--success)]" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--success)]">
                All Clear
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={onToggleTheme}
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--muted)] px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--foreground)] transition-colors hover:bg-[var(--background)]"
          >
            {theme === "dark" ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3a6.75 6.75 0 1 0 9 9A9 9 0 1 1 12 3Z" />
              </svg>
            )}
            {theme === "dark" ? "Light" : "Dark"}
          </button>

          <button
            onClick={onRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.22em] text-white transition-colors hover:bg-[var(--accent-secondary)] disabled:opacity-50"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15A9 9 0 1 1 18.36 5.64L23 10" />
            </svg>
            {refreshing ? "Syncing..." : "Refresh"}
          </button>

          <div className="hidden h-8 w-px bg-[var(--border)] lg:block" />

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-3 rounded-full border border-transparent p-1 pr-3 transition-all hover:border-[var(--border)] hover:bg-[var(--muted)]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--card)] bg-[var(--accent)] text-xs font-bold text-white shadow-sm">
                {userLabel[0]?.toUpperCase() ?? "A"}
              </div>
              <div className="hidden text-left md:block">
                <p className="text-xs font-bold leading-none text-[var(--foreground)]">{userLabel}</p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                  Protected Session
                </p>
              </div>
              <svg
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                className={`transition-transform duration-200 ${showProfileMenu ? "rotate-180" : ""}`}
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 z-50 mt-3 w-60 animate-fade-in rounded-2xl border border-[var(--border)] bg-[var(--card)] py-2 shadow-xl">
                <div className="mb-2 border-b border-[var(--border)] px-4 py-3">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--muted-foreground)]">
                    Active Account
                  </p>
                  <p className="truncate text-xs font-semibold text-[var(--foreground)]">
                    {user?.email || userLabel}
                  </p>
                  {user?.username ? (
                    <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
                      UPI ID: {`${user.username}@PayGuard`}
                    </p>
                  ) : null}
                </div>

                <button
                  onClick={onOpenProfile}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs text-[var(--muted-foreground)] transition-all hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  Account Profile
                </button>

                <button
                  onClick={onOpenSecurity}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs text-[var(--muted-foreground)] transition-all hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  Risk Monitor
                </button>

                <div className="my-2 h-px bg-[var(--border)]" />

                <button
                  onClick={onLogout}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-xs font-bold text-[var(--danger)] transition-all hover:bg-[var(--danger)]/5"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Terminate Session
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
