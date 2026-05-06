"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AuthPage from "./AuthOtpPage";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import AnalysisPage from "./pages/AnalysisPage";
import BankingWorkspace from "./pages/BankingWorkspace";
import OverviewPage from "./pages/OverviewPage";
import StatementsPage from "./pages/StatementsPage";

const API_BASE = "http://127.0.0.1:8000/api";
const STORAGE_KEYS = {
  access: "access_token",
  refresh: "refresh_token",
  user: "user_data",
  primaryUpi: "primary_upi",
  theme: "fraudlens_theme",
} as const;

const NAV_ITEMS = [
  { id: "dashboard", label: "Overview" },
  { id: "banking", label: "Banking" },
  { id: "statement", label: "Statements" },
  { id: "analysis", label: "Analysis" },
] as const;

type Theme = "light" | "dark";
type PageId = (typeof NAV_ITEMS)[number]["id"];

type AppUser = {
  id?: number;
  username?: string;
  email?: string;
  full_name?: string;
  primary_upi?: string | null;
};

type TransactionRecord = {
  id: number | string;
  txn_id?: string;
  timestamp: string;
  transaction_type?: string;
  sender_upi?: string;
  receiver_upi?: string;
  sender?: string;
  receiver?: string;
  amount: number;
  description?: string;
  status: "safe" | "fraud" | "suspicious" | "review";
  risk_score: number;
  city?: string;
  flags?: string[];
  is_fraud?: boolean;
};

type DashboardStats = {
  total: number;
  fraud_count: number;
  suspicious_count: number;
  safe_count: number;
  fraud_rate: number;
  total_fraud_amount: number;
};

type SessionState = {
  accessToken: string | null;
  refreshToken: string | null;
  primaryUpi: string | null;
  user: AppUser | null;
};

const EMPTY_STATS: DashboardStats = {
  total: 0,
  fraud_count: 0,
  suspicious_count: 0,
  safe_count: 0,
  fraud_rate: 0,
  total_fraud_amount: 0,
};

function clearStoredSession() {
  localStorage.removeItem(STORAGE_KEYS.access);
  localStorage.removeItem(STORAGE_KEYS.refresh);
  localStorage.removeItem(STORAGE_KEYS.user);
  localStorage.removeItem(STORAGE_KEYS.primaryUpi);
}

function isTokenErrorMessage(message: string) {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("given token not valid for any token type") ||
    normalized.includes("token is invalid or expired") ||
    normalized.includes("token_not_valid") ||
    normalized.includes("access token") ||
    normalized.includes("authorization")
  );
}

async function readApiPayload(response: Response) {
  let payload: Record<string, unknown> = {};
  const responseText = await response.text();

  try {
    payload = responseText ? (JSON.parse(responseText) as Record<string, unknown>) : {};
  } catch {
    payload = {};
  }

  return { payload, responseText };
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    if (error.message === "Request failed") {
      return "Dashboard data is not ready yet. Refresh once more in a moment.";
    }
    return error.message;
  }
  return "Something went wrong while talking to the backend.";
}

function toNumber(value: unknown) {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function buildTransactionKey(txn: Pick<TransactionRecord, "txn_id" | "id">) {
  return txn.txn_id || String(txn.id);
}

function normalizeTransaction(raw: Record<string, unknown>): TransactionRecord {
  const statusValue = String(raw.status || (raw.is_fraud ? "fraud" : "safe"));
  const status = (["safe", "fraud", "suspicious", "review"].includes(statusValue)
    ? statusValue
    : "safe") as TransactionRecord["status"];

  return {
    id: (raw.id as number | string | undefined) ?? String(raw.txn_id || `txn-${Date.now()}`),
    txn_id: typeof raw.txn_id === "string" ? raw.txn_id : undefined,
    timestamp: typeof raw.timestamp === "string" ? raw.timestamp : new Date().toISOString(),
    transaction_type: typeof raw.transaction_type === "string" ? raw.transaction_type : undefined,
    sender_upi: typeof raw.sender_upi === "string" ? raw.sender_upi : undefined,
    receiver_upi: typeof raw.receiver_upi === "string" ? raw.receiver_upi : undefined,
    sender: typeof raw.sender === "string" ? raw.sender : undefined,
    receiver: typeof raw.receiver === "string" ? raw.receiver : undefined,
    amount: toNumber(raw.amount),
    description: typeof raw.description === "string" ? raw.description : undefined,
    status,
    risk_score: toNumber(raw.risk_score),
    city: typeof raw.city === "string" ? raw.city : undefined,
    flags: Array.isArray(raw.flags) ? raw.flags.map((flag) => String(flag)) : [],
    is_fraud: Boolean(raw.is_fraud),
  };
}

function normalizeStats(raw: Record<string, unknown>): DashboardStats {
  const total = toNumber(raw.total);
  const fraudCount = toNumber(raw.fraud_count);
  const suspiciousCount = toNumber(raw.suspicious_count);
  const safeCount = toNumber(raw.safe_count);

  return {
    total,
    fraud_count: fraudCount,
    suspicious_count: suspiciousCount,
    safe_count: safeCount,
    fraud_rate: total ? Number((((fraudCount / total) * 100) || 0).toFixed(2)) : 0,
    total_fraud_amount: toNumber(raw.total_fraud_amount),
  };
}

function mergeTransactions(current: TransactionRecord[], incoming: TransactionRecord[]) {
  const combined = [...current];
  const seen = new Set(current.map((txn) => buildTransactionKey(txn)));

  incoming.forEach((txn) => {
    const key = buildTransactionKey(txn);
    if (seen.has(key)) {
      const existingIndex = combined.findIndex((item) => buildTransactionKey(item) === key);
      combined[existingIndex] = txn;
      return;
    }
    seen.add(key);
    combined.push(txn);
  });

  return combined
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime())
    .slice(0, 120);
}

function incrementStats(current: DashboardStats, txn: TransactionRecord) {
  const next = { ...current, total: current.total + 1 };

  if (txn.status === "fraud") {
    next.fraud_count += 1;
    next.total_fraud_amount += txn.amount;
  } else if (txn.status === "suspicious") {
    next.suspicious_count += 1;
  } else {
    next.safe_count += 1;
  }

  next.fraud_rate = next.total ? Number(((next.fraud_count / next.total) * 100).toFixed(2)) : 0;
  return next;
}

async function fetchOverview(
  apiFetch: (path: string, init?: RequestInit, isMultipart?: boolean) => Promise<Record<string, unknown>>,
) {
  const [statsPayload, transactionsPayload] = await Promise.all([
    apiFetch("/stats/"),
    apiFetch("/transactions/?page_size=60"),
  ]);

  const rows = Array.isArray(transactionsPayload.results)
    ? transactionsPayload.results
    : [];

  return {
    stats: normalizeStats(statsPayload),
    transactions: rows.map((row) => normalizeTransaction(row as Record<string, unknown>)),
  };
}

async function downloadFraudReport(token: string) {
  const response = await fetch(`${API_BASE}/download-csv/`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Could not generate fraud CSV.");
  }

  const disposition = response.headers.get("content-disposition") || "";
  const fileNameMatch = disposition.match(/filename="([^"]+)"/);
  const fileName = fileNameMatch?.[1] || "fraud-report.csv";

  return {
    blob: await response.blob(),
    fileName,
  };
}

export default function AppShell() {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<Theme>("dark");
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [session, setSession] = useState<SessionState>({
    accessToken: null,
    refreshToken: null,
    primaryUpi: null,
    user: null,
  });
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [refreshing, setRefreshing] = useState(false);
  const [connected, setConnected] = useState(false);
  const [globalError, setGlobalError] = useState("");
  const transactionsRef = useRef<TransactionRecord[]>([]);
  const sessionRef = useRef<SessionState>({
    accessToken: null,
    refreshToken: null,
    primaryUpi: null,
    user: null,
  });
  const refreshPromiseRef = useRef<Promise<string> | null>(null);

  useEffect(() => {
    transactionsRef.current = transactions;
  }, [transactions]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
      }

      const accessToken = localStorage.getItem(STORAGE_KEYS.access);
      const refreshToken = localStorage.getItem(STORAGE_KEYS.refresh);
      const primaryUpi = localStorage.getItem(STORAGE_KEYS.primaryUpi);
      const rawUser = localStorage.getItem(STORAGE_KEYS.user);

      if (accessToken && rawUser) {
        const user = JSON.parse(rawUser) as AppUser;
        setSession({
          accessToken,
          refreshToken,
          primaryUpi,
          user: { ...user, primary_upi: primaryUpi },
        });
      }
    } catch {
      clearStoredSession();
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    if (!session.accessToken) return;

    let cancelled = false;
    setRefreshing(true);

    fetchOverview(apiFetch)
      .then((overview) => {
        if (cancelled) return;
        setStats(overview.stats);
        setTransactions(overview.transactions);
        setGlobalError("");
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setGlobalError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRefreshing(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // We refresh overview when the active access token changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.accessToken]);

  useEffect(() => {
    if (!session.accessToken) return;

    const source = new EventSource(
      `${API_BASE}/stream/?token=${encodeURIComponent(session.accessToken)}`,
    );

    source.onopen = () => {
      setConnected(true);
    };

    source.onerror = () => {
      setConnected(false);
      source.close();
    };

    source.onmessage = (event) => {
      try {
        const parsed = normalizeTransaction(
          JSON.parse(event.data) as Record<string, unknown>,
        );
        const key = buildTransactionKey(parsed);

        if (transactionsRef.current.some((txn) => buildTransactionKey(txn) === key)) {
          return;
        }

        setTransactions((current) => mergeTransactions(current, [parsed]));
        setStats((current) => incrementStats(current, parsed));
      } catch {
        setConnected(false);
      }
    };

    return () => {
      setConnected(false);
      source.close();
    };
  }, [session.accessToken]);

  const fraudAlerts = useMemo(
    () =>
      transactions
        .slice(0, 12)
        .filter((txn) => txn.status === "fraud" || txn.status === "suspicious").length,
    [transactions],
  );

  const currentPageLabel = useMemo(
    () => NAV_ITEMS.find((item) => item.id === activePage)?.label || "Overview",
    [activePage],
  );

  function expireSession(message = "Your session expired. Please log in again.") {
    clearStoredSession();
    setTransactions([]);
    setStats(EMPTY_STATS);
    setSession({
      accessToken: null,
      refreshToken: null,
      primaryUpi: null,
      user: null,
    });
    setGlobalError(message);
  }

  async function refreshAccessToken() {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const activeRefreshToken = sessionRef.current.refreshToken;
    if (!activeRefreshToken) {
      expireSession();
      throw new Error("Your session expired. Please log in again.");
    }

    refreshPromiseRef.current = (async () => {
      const response = await fetch(`${API_BASE}/auth/token/refresh/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refresh: activeRefreshToken }),
      });

      const { payload, responseText } = await readApiPayload(response);

      if (!response.ok || typeof payload.access !== "string") {
        const message =
          String(payload.detail || payload.error || "").trim() ||
          (responseText.trim().startsWith("<!DOCTYPE") || responseText.trim().startsWith("<html")
            ? "The backend returned an HTML error page while restoring your session."
            : "Your session expired. Please log in again.");
        expireSession(message);
        throw new Error(message);
      }

      const nextAccessToken = payload.access;
      localStorage.setItem(STORAGE_KEYS.access, nextAccessToken);
      setSession((current) => ({
        ...current,
        accessToken: nextAccessToken,
      }));
      return nextAccessToken;
    })();

    try {
      return await refreshPromiseRef.current;
    } finally {
      refreshPromiseRef.current = null;
    }
  }

  async function apiFetch(
    path: string,
    init: RequestInit = {},
    isMultipart = false,
    retryOnAuthError = true,
  ) {
    const accessToken = sessionRef.current.accessToken;
    if (!accessToken) {
      throw new Error("Please log in again.");
    }

    const headers = new Headers(init.headers || {});
    headers.set("Authorization", `Bearer ${accessToken}`);
    headers.set("Accept", "application/json");
    if (!isMultipart) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
    });

    const { payload, responseText } = await readApiPayload(response);

    if (!response.ok) {
      const errorMessage = String(payload.error || payload.detail || "").trim();
      const looksLikeTokenError =
        response.status === 401 ||
        response.status === 403 ||
        (errorMessage ? isTokenErrorMessage(errorMessage) : false);

      if (looksLikeTokenError && retryOnAuthError && sessionRef.current.refreshToken) {
        await refreshAccessToken();
        return apiFetch(path, init, isMultipart, false);
      }

      if (looksLikeTokenError) {
        expireSession("Your session expired. Please log in again.");
        throw new Error("Your session expired. Please log in again.");
      }

      if (errorMessage) {
        throw new Error(errorMessage);
      }

      if (responseText.trim().startsWith("<!DOCTYPE") || responseText.trim().startsWith("<html")) {
        throw new Error("The backend returned an HTML error page. Please restart the backend server and try again.");
      }

      throw new Error("Request failed");
    }

    return payload;
  }

  async function getActiveAccessToken() {
    const currentToken = sessionRef.current.accessToken;
    if (sessionRef.current.refreshToken) {
      try {
        return await refreshAccessToken();
      } catch {
        if (currentToken) {
          return currentToken;
        }
        throw new Error("Your session expired. Please log in again.");
      }
    }

    if (currentToken) {
      return currentToken;
    }

    throw new Error("Your session expired. Please log in again.");
  }

  async function refreshOverview(silent = false) {
    if (!session.accessToken) return;

    if (!silent) {
      setRefreshing(true);
    }

    try {
      const overview = await fetchOverview(apiFetch);
      setStats(overview.stats);
      setTransactions(overview.transactions);
      setGlobalError("");
    } catch (error: unknown) {
      setGlobalError(getErrorMessage(error));
    } finally {
      if (!silent) {
        setRefreshing(false);
      }
    }
  }

  function handleLoginSuccess(data: Record<string, unknown>) {
    const nextSession: SessionState = {
      accessToken: String(data.access || ""),
      refreshToken: String(data.refresh || ""),
      primaryUpi: typeof data.primary_upi === "string" ? data.primary_upi : null,
      user: data.user
        ? ({ ...(data.user as AppUser), primary_upi: data.primary_upi as string | null })
        : null,
    };

    localStorage.setItem(STORAGE_KEYS.access, nextSession.accessToken || "");
    localStorage.setItem(STORAGE_KEYS.refresh, nextSession.refreshToken || "");
    if (nextSession.user) {
      localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(nextSession.user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.user);
    }
    localStorage.setItem(STORAGE_KEYS.primaryUpi, nextSession.primaryUpi || "");

    setSession(nextSession);
    setGlobalError("");
    setActivePage("dashboard");
    setSidebarOpen(false);
  }

  function handleLogout() {
    expireSession("");
    setSidebarOpen(false);
  }

  async function handleDownloadFraudCsv() {
    if (!session.accessToken) return;

    try {
      const activeToken = await getActiveAccessToken();
      const report = await downloadFraudReport(activeToken);
      const fileUrl = window.URL.createObjectURL(report.blob);
      const anchor = document.createElement("a");
      anchor.href = fileUrl;
      anchor.download = report.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(fileUrl);
    } catch (error: unknown) {
      setGlobalError(getErrorMessage(error));
    }
  }

  const pageContent =
    activePage === "banking" ? (
      <BankingWorkspace
        user={session.user || {}}
        apiFetch={apiFetch}
        onDataChanged={() => {
          void refreshOverview(true);
        }}
      />
    ) : activePage === "statement" ? (
      <StatementsPage
        transactions={transactions}
        user={session.user || {}}
        apiFetch={apiFetch}
        getAccessToken={getActiveAccessToken}
        onDownloadFraud={handleDownloadFraudCsv}
        onImported={() => {
          void refreshOverview(true);
        }}
      />
    ) : activePage === "analysis" ? (
      <AnalysisPage transactions={transactions} stats={stats} />
    ) : (
      <OverviewPage
        transactions={transactions}
        stats={stats}
        onRefresh={() => {
          void refreshOverview();
        }}
        onNavigate={(page) => setActivePage(page as PageId)}
      />
    );

  if (!hydrated) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="glass-panel rounded-[28px] px-8 py-6 text-center">
          <p className="small-caps text-[var(--accent)]">PayGuard</p>
          <h1
            className="mt-3 text-3xl font-semibold text-[var(--foreground)]"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            Preparing your workspace
          </h1>
        </div>
      </main>
    );
  }

  if (!session.accessToken || !session.user) {
    return (
      <main className="relative min-h-screen">
        <div className="fixed right-6 top-6 z-50">
          <button
            onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
            className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[color:var(--card)]/92 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--foreground)] shadow-[0_18px_50px_-30px_rgba(0,0,0,0.65)] backdrop-blur transition-colors hover:bg-[var(--muted)]"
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
            {theme === "light" ? "Dark Theme" : "Light Theme"}
          </button>
        </div>
        <AuthPage onLoginSuccess={handleLoginSuccess} />
      </main>
    );
  }

  return (
    <main className="min-h-screen text-[var(--foreground)]">
      <div className="flex min-h-screen">
        {sidebarOpen ? (
          <div className="fixed inset-0 z-50 flex">
            <button
              type="button"
              className="absolute inset-0 bg-black/65"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            />
            <div className="relative z-10">
              <Sidebar
                activePage={activePage}
                onNavigate={(page) => {
                  setActivePage(page as PageId);
                  setSidebarOpen(false);
                }}
                stats={stats}
                connected={connected}
                user={session.user}
              />
            </div>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            user={session.user}
            theme={theme}
            currentPageLabel={currentPageLabel}
            onToggleSidebar={() => setSidebarOpen(true)}
            onToggleTheme={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
            onLogout={handleLogout}
            onOpenProfile={() => setActivePage("banking")}
            onOpenSecurity={() => setActivePage("analysis")}
            onRefresh={() => {
              void refreshOverview();
            }}
            refreshing={refreshing}
            fraudAlerts={fraudAlerts}
          />

          <div className="border-b border-[var(--border)] bg-[color:var(--card)]/72 px-4 py-3 lg:hidden">
            <div className="flex gap-2 overflow-x-auto">
              {NAV_ITEMS.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActivePage(item.id)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                      isActive
                        ? "bg-[var(--accent)] text-white"
                        : "border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {globalError ? (
            <div className="px-4 pt-4 md:px-8">
              <div className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-muted)] px-4 py-3 text-sm text-[var(--danger)]">
                {globalError}
              </div>
            </div>
          ) : null}

          <section className="flex-1 pb-8">{pageContent}</section>
        </div>
      </div>
    </main>
  );
}
