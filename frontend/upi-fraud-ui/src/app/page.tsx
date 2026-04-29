/*
"use client";
import { useEffect, useMemo, useState } from "react";

const API_BASE = "http://127.0.0.1:8000/api";

type User = {
  username: string;
  email?: string;
  is_staff?: boolean;
};

type Txn = {
  id: number;
  sender_username?: string;
  sender_upi_id: string;
  receiver_upi_id: string;
  receiver_username?: string | null;
  amount: number;
  status: "safe" | "fraud";
  risk_score: number;
  reason: string;
  created_at: string;
};

type Account = {
  id: number;
  username?: string;
  account_number: string;
  upi_id: string;
  balance: number;
};

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({ username: "", email: "", password: "" });
  const [authError, setAuthError] = useState("");

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<number | "">("");
  const [receiverUpi, setReceiverUpi] = useState("");
  const [amount, setAmount] = useState("");
  const [result, setResult] = useState<{
    risk_score: number;
    status: "safe" | "fraud";
    reason: string;
    transaction: Txn;
    alert?: string;
  } | null>(null);
  const [history, setHistory] = useState<Txn[]>([]);
  const [filter, setFilter] = useState<"all" | "fraud" | "safe">("all");
  const [error, setError] = useState("");
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    loadAccounts();
    loadHistory();
  }, [token]);

  useEffect(() => {
    if (!token || !isLive) return;
    const interval = setInterval(() => {
      loadHistory(filter);
    }, 3000);
    return () => clearInterval(interval);
  }, [token, isLive, filter]);

  async function authSubmit() {
    setAuthError("");
    const endpoint = mode === "login" ? "/auth/login/" : "/auth/register/";
    const payload = mode === "login" 
      ? { username: authForm.username, password: authForm.password }
      : { username: authForm.username, email: authForm.email, password: authForm.password };

    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "Authentication failed");
      return;
    }

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
  }

  async function api(path: string, options: RequestInit = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Token ${token}`,
        ...(options.headers || {}),
      },
    });
    let data: any = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data.results !== undefined ? data.results : data;
  }

  async function loadAccounts() {
    try {
      const data = await api("/accounts/");
      setAccounts(data);
      if (data.length && selectedAccount === "") setSelectedAccount(data[0].id);
    } catch (e: any) { setError(e.message); }
  }

  async function loadHistory(statusValue: "all" | "fraud" | "safe" = filter) {
    try {
      const query = statusValue === "all" ? "" : `?status=${statusValue}`;
      const path = user?.is_staff ? `/transactions/admin/history/${query}` : `/transactions/history/${query}`;
      const data = await api(path);
      setHistory(data);
    } catch (e: any) { setError(e.message); }
  }

  async function doTransfer() {
    setError("");
    setResult(null);
    if (!selectedAccount || !receiverUpi.trim() || !amount) return;
    try {
      const data = await api("/transactions/transfer/", {
        method: "POST",
        body: JSON.stringify({
          sender_account_id: selectedAccount,
          receiver_upi_id: receiverUpi.trim().toLowerCase(),
          amount: Number(amount),
        }),
      });
      setResult(data);
      await loadAccounts();
      await loadHistory();
    } catch (e: any) { setError(e.message); }
  }

  async function createAccount() {
    try {
      await api("/accounts/create/", { method: "POST", body: JSON.stringify({}) });
      await loadAccounts();
    } catch (e: any) { setError(e.message); }
  }

  async function simulate() {
    try {
      await api("/transactions/simulate/", {
        method: "POST",
        body: JSON.stringify({ count: 1 }),
      });
      await loadAccounts();
      await loadHistory();
    } catch (e: any) { setError(e.message); }
  }

  const filteredHistory = useMemo(() => {
    if (filter === "all") return history;
    return history.filter((h) => h.status === filter);
  }, [history, filter]);

  const totalBalance = useMemo(() => accounts.reduce((sum, acc) => sum + acc.balance, 0), [accounts]);
  const fraudCount = useMemo(() => history.filter(h => h.status === "fraud").length, [history]);
  
  const SmoothChart = () => (
    <svg className="w-full h-32 mt-4" viewBox="0 0 400 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF6B35" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#FF6B35" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M0,80 C50,60 100,90 150,50 C200,10 250,70 300,40 C350,10 400,30 400,30 L400,100 L0,100 Z"
        fill="url(#chartGradient)"
      />
      <path
        d="M0,80 C50,60 100,90 150,50 C200,10 250,70 300,40 C350,10 400,30 400,30"
        fill="none"
        stroke="#FF6B35"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (!token || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center p-8 bg-[var(--background)]">
        <div className="card w-full max-w-md shadow-soft">
          <h1 className="text-3xl text-center mb-8 text-[var(--primary)]">FraudLens</h1>
          <div className="flex justify-center gap-4 mb-8">
            <button onClick={() => setMode("login")} className={`pb-2 px-4 ${mode === "login" ? "border-b-2 border-[var(--primary)] font-semibold" : "text-gray-400"}`}>Login</button>
            <button onClick={() => setMode("register")} className={`pb-2 px-4 ${mode === "register" ? "border-b-2 border-[var(--primary)] font-semibold" : "text-gray-400"}`}>Register</button>
          </div>
          <div className="space-y-4">
            <input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--primary)]" placeholder="Username" value={authForm.username} onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })} />
            {mode === "register" && (
              <input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--primary)]" placeholder="Email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
            )}
            <input className="w-full bg-gray-50 border-none rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--primary)]" type="password" placeholder="Password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
            {authError && <p className="text-red-500 text-sm text-center">{authError}</p>}
            <button className="w-full bg-[var(--primary)] text-white font-semibold rounded-xl px-4 py-3 mt-4 hover:opacity-90 transition-opacity" onClick={authSubmit}>
              {mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)] p-4 md:p-8 text-[var(--foreground)]">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl">Overview</h1>
            <p className="text-[var(--muted-foreground)]">Welcome back, {user.username}</p>
          </div>
          <div className="flex gap-4">
            <button className="bg-white px-6 py-2 rounded-full shadow-sm text-sm font-medium hover:bg-gray-50" onClick={simulate}>
              Simulate Txn
            </button>
            <button className={`${isLive ? "bg-red-50 text-red-600" : "bg-white"} px-6 py-2 rounded-full shadow-sm text-sm font-medium hover:opacity-80`} onClick={() => setIsLive(!isLive)}>
              {isLive ? "Stop Live" : "Start Live"}
            </button>
            <button className="bg-[var(--foreground)] text-white px-6 py-2 rounded-full shadow-sm text-sm font-medium" onClick={() => { localStorage.clear(); setToken(null); setUser(null); }}>
              Logout
            </button>
          </div>
        </header>

        {/* ALERTS * /}
        {result?.alert && (
          <div className="bg-red-500 text-white px-6 py-4 rounded-2xl flex items-center justify-between shadow-hover animate-fade-in">
            <div className="flex items-center gap-3">
              <span className="text-2xl">🚨</span>
              <span className="font-medium">{result.alert}</span>
            </div>
            <button onClick={() => setResult(null)} className="opacity-80 hover:opacity-100">Dismiss</button>
          </div>
        )}

        {/* TOP SECTION * /}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card bg-[var(--primary)] text-white md:col-span-1 shadow-hover relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
            <div className="relative z-10 flex flex-col justify-between h-full">
              <div>
                <p className="text-white/80 font-medium mb-1">Total Balance</p>
                <h2 className="text-4xl font-bold mb-6">₹{totalBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</h2>
              </div>
              <div className="flex items-center justify-between mt-auto">
                <div className="bg-white/20 px-4 py-2 rounded-xl text-sm backdrop-blur-sm">
                  {accounts.length} Active Accounts
                </div>
                <button onClick={createAccount} className="bg-white text-[var(--primary)] px-4 py-2 rounded-xl text-sm font-semibold hover:bg-white/90">
                  + New Account
                </button>
              </div>
            </div>
          </div>
          <div className="card md:col-span-2 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-lg font-medium">Activity Overview</h3>
              <div className="flex gap-6 text-sm">
                <div>Total Txns: <strong className="ml-1">{history.length}</strong></div>
                <div>Fraud Detected: <strong className="ml-1 text-[var(--danger)]">{fraudCount}</strong></div>
              </div>
            </div>
            <SmoothChart />
          </div>
        </div>

        {/* MIDDLE SECTION * /}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Transfer Card * /}
          <div className="card flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-medium mb-6">Quick Transfer</h3>
              {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
              <div className="space-y-4">
                <select 
                  className="w-full bg-[var(--muted)] border-none rounded-2xl px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--primary)]" 
                  value={selectedAccount} 
                  onChange={(e) => setSelectedAccount(Number(e.target.value))}
                >
                  <option value="">Select sender account</option>
                  {accounts.map((acc) => <option key={acc.id} value={acc.id}>{acc.upi_id}</option>)}
                </select>
                <input 
                  className="w-full bg-[var(--muted)] border-none rounded-2xl px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--primary)]" 
                  placeholder="Receiver UPI ID" 
                  value={receiverUpi} 
                  onChange={(e) => setReceiverUpi(e.target.value)} 
                />
                <input 
                  className="w-full bg-[var(--muted)] border-none rounded-2xl px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--primary)]" 
                  placeholder="Amount" 
                  type="number" 
                  value={amount} 
                  onChange={(e) => setAmount(e.target.value)} 
                />
              </div>
            </div>
            <button className="w-full bg-[var(--foreground)] text-white font-semibold rounded-2xl px-4 py-4 mt-6 hover:bg-gray-800 transition-colors shadow-soft" onClick={doTransfer}>
              Send Money
            </button>
          </div>

          {/* Stats Grid * /}
          <div className="card md:col-span-2">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-medium">Recent Transactions</h3>
              <select className="bg-[var(--muted)] border-none rounded-xl px-4 py-2 outline-none text-sm" value={filter} onChange={(e) => setFilter(e.target.value as any)}>
                <option value="all">All Transactions</option>
                <option value="fraud">Fraud Only</option>
                <option value="safe">Safe Only</option>
              </select>
            </div>
            <div className="overflow-hidden overflow-y-auto max-h-[300px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[var(--muted-foreground)] text-sm border-b border-gray-100">
                    <th className="pb-3 font-medium">Receiver</th>
                    <th className="pb-3 font-medium">Amount</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium text-right">Risk Score</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.map((tx) => (
                    <tr key={tx.id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors group">
                      <td className="py-4">
                        <p className="font-medium">{tx.receiver_username || tx.receiver_upi_id}</p>
                        <p className="text-xs text-[var(--muted-foreground)]">{new Date(tx.created_at).toLocaleTimeString()}</p>
                      </td>
                      <td className="py-4 font-medium">₹{Number(tx.amount).toLocaleString('en-IN')}</td>
                      <td className="py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${tx.status === 'fraud' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                          {tx.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-4 text-right">
                        <div className="flex flex-col items-end">
                          <span className={`font-semibold ${tx.risk_score > 50 ? 'text-red-500' : 'text-gray-900'}`}>{tx.risk_score}/100</span>
                          {tx.reason && <span className="text-[10px] text-[var(--muted-foreground)] max-w-[120px] truncate" title={tx.reason}>{tx.reason}</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredHistory.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-[var(--muted-foreground)]">No transactions found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
*/
export { default } from "./AppShell";
