"use client";
import { useEffect, useMemo, useState } from "react";

const API_BASE = "http://127.0.0.1:8000/api";

export default function BankingPage({ user, onDataChanged }) {
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [transferData, setTransferData] = useState({
    sender_upi: "",
    receiver_upi: "",
    amount: "",
    description: ""
  });
  const [addMoneyData, setAddMoneyData] = useState({
    account_id: "",
    amount: "",
    description: "Added money from linked bank account"
  });
  const [transferLoading, setTransferLoading] = useState(false);
  const [moneyLoading, setMoneyLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const totalBalance = useMemo(
    () => accounts.reduce((sum, account) => sum + Number(account.balance || 0), 0),
    [accounts]
  );
  const primaryUpi = accounts[0]?.upi_ids?.[0] || (user?.username ? `${user.username}@PayGuard` : "");

  useEffect(() => {
    loadUserData();
  }, []);

  async function loadUserData() {
    try {
      setLoading(true);
      const token = localStorage.getItem("access_token");

      const [accountsRes, historyRes] = await Promise.all([
        fetch(`${API_BASE}/accounts/`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`${API_BASE}/history/?page_size=10`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      const accountsData = await accountsRes.json();
      const historyData = await historyRes.json();

      if (!accountsRes.ok) {
        throw new Error(accountsData.error || "Failed to load banking data");
      }

      if (!historyRes.ok) {
        throw new Error(historyData.error || "Failed to load transaction history");
      }

      setAccounts(accountsData.accounts || []);
      setTransactions(historyData.transactions || []);

      if (accountsData.accounts?.length > 0 && accountsData.accounts[0].upi_ids?.length > 0) {
        setTransferData(prev => ({
          ...prev,
          sender_upi: accountsData.accounts[0].upi_ids[0]
        }));
        setAddMoneyData(prev => ({
          ...prev,
          account_id: prev.account_id || String(accountsData.accounts[0].id)
        }));
      }

      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Request failed while loading banking data");
    } finally {
      setLoading(false);
    }
  }

  async function handleTransfer() {
    if (!transferData.sender_upi || !transferData.receiver_upi || !transferData.amount) {
      return setError("Please fill all required fields");
    }

    if (parseFloat(transferData.amount) <= 0) {
      return setError("Amount must be positive");
    }

    setTransferLoading(true);
    setError("");
    setSuccess("");

    try {
      const token = localStorage.getItem("access_token");
      const res = await fetch(`${API_BASE}/transfer/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(transferData)
      });

      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Transfer failed");
      }

      setSuccess(`Transfer successful! Transaction ID: ${data.transaction.txn_id}`);
      setTransferData({
        sender_upi: transferData.sender_upi,
        receiver_upi: "",
        amount: "",
        description: ""
      });
      
      loadUserData();
      onDataChanged?.();
      
    } catch (e) {
      setError(e.message);
    } finally {
      setTransferLoading(false);
    }
  }

  async function handleAddMoney() {
    if (!addMoneyData.account_id || !addMoneyData.amount) {
      return setError("Please select account and amount");
    }

    if (parseFloat(addMoneyData.amount) <= 0) {
      return setError("Amount must be positive");
    }

    setMoneyLoading(true);
    setError("");
    setSuccess("");

    try {
      const token = localStorage.getItem("access_token");
      const res = await fetch(`${API_BASE}/accounts/add-money/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(addMoneyData)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Add money failed");
      }

      setSuccess(`Money added successfully. Available balance: ${data.new_balance}`);
      setAddMoneyData((prev) => ({
        ...prev,
        amount: ""
      }));

      await loadUserData();
      onDataChanged?.();
    } catch (moneyError) {
      setError(moneyError instanceof Error ? moneyError.message : "Add money failed");
    } finally {
      setMoneyLoading(false);
    }
  }

  const formatAmount = (amount) => `Rs ${Number(amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const formatDate = (dateStr) => new Date(dateStr).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[var(--muted-foreground)]">Loading your PayGuard banking workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto animate-fade-in">
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="glass-panel rounded-[28px] p-7">
          <div className="section-label">
            <span />
            <span className="section-label-text">Banking</span>
            <span />
          </div>
          <h2 className="mt-4 text-4xl font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>
            Welcome, {user.full_name || user.username}
          </h2>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--muted-foreground)]">
            Yahan se paise add honge, available balance update hoga, aur aapka PayGuard UPI secure transfer ke liye use hoga.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Available Balance</p>
              <p className="mt-3 text-3xl font-serif font-semibold text-[var(--success)]" style={{ fontFamily: 'var(--font-serif)' }}>
                {formatAmount(totalBalance)}
              </p>
            </div>
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Primary UPI</p>
              <p className="mt-3 break-all font-mono text-sm text-[var(--foreground)]">{primaryUpi}</p>
            </div>
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Linked Accounts</p>
              <p className="mt-3 text-3xl font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>
                {accounts.length}
              </p>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-[28px] p-7">
          <p className="small-caps text-[var(--muted-foreground)]">Account Profile</p>
          <h3 className="mt-3 text-2xl font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>
            {user.full_name || user.username}
          </h3>
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">Username</p>
              <p className="mt-2 text-sm text-[var(--foreground)]">{user.username || "-"}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">Email</p>
              <p className="mt-2 break-all text-sm text-[var(--foreground)]">{user.email || "-"}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">UPI Handle</p>
              <p className="mt-2 break-all font-mono text-sm text-[var(--foreground)]">{primaryUpi}</p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-muted)] p-4 text-[var(--danger)] text-sm">
          {error}
        </div>
      )}
      
      {success && (
        <div className="rounded-2xl border border-[var(--success)] bg-[var(--success-muted)] p-4 text-[var(--success)] text-sm">
          {success}
        </div>
      )}

      {/* Accounts Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts.map((account) => (
          <div key={account.id} className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-serif font-semibold" style={{ fontFamily: 'var(--font-serif)' }}>
                {account.bank_name} Bank
              </h3>
              <span className={`px-2 py-1 rounded text-xs font-semibold ${
                account.is_active ? "bg-[var(--success-muted)] text-[var(--success)]" : "bg-[var(--danger-muted)] text-[var(--danger)]"
              }`}>
                {account.is_active ? "Active" : "Inactive"}
              </span>
            </div>
            
            <div className="space-y-3">
              <div>
                <p className="small-caps text-[var(--muted-foreground)]">Account Number</p>
                <p className="font-mono text-sm">{account.account_number}</p>
              </div>
              
              <div>
                <p className="small-caps text-[var(--muted-foreground)]">Balance</p>
                <p className="text-2xl font-serif font-semibold text-[var(--success)]" style={{ fontFamily: 'var(--font-serif)' }}>
                  {formatAmount(account.balance)}
                </p>
              </div>
              
              <div>
                <p className="small-caps text-[var(--muted-foreground)]">UPI IDs</p>
                <div className="space-y-1">
                  {account.upi_ids.map((upi, idx) => (
                    <p key={idx} className="text-sm font-mono bg-[var(--muted)] px-2 py-1 rounded">
                      {upi}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="small-caps text-[var(--muted-foreground)]">Add Money</p>
            <h3 className="mt-2 text-2xl font-serif font-semibold text-[var(--foreground)]" style={{ fontFamily: 'var(--font-serif)' }}>
              Bring balance into PayGuard
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--muted-foreground)]">
              Linked account select karke amount add karo. Iske baad available balance turant show hoga aur statement history me bhi entry save ho jayegi.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-[1.2fr_0.9fr_1.2fr_auto]">
          <select
            className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50"
            value={addMoneyData.account_id}
            onChange={(e) => setAddMoneyData({...addMoneyData, account_id: e.target.value})}
          >
            <option value="">Select account</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={String(acc.id)}>{acc.bank_name} ({acc.account_number})</option>
            ))}
          </select>

          <input
            className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50"
            type="number"
            placeholder="Amount"
            min="1"
            step="0.01"
            value={addMoneyData.amount}
            onChange={(e) => setAddMoneyData({...addMoneyData, amount: e.target.value})}
          />

          <input
            className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50"
            type="text"
            placeholder="Added money from linked bank account"
            value={addMoneyData.description}
            onChange={(e) => setAddMoneyData({...addMoneyData, description: e.target.value})}
          />

          <button
            onClick={handleAddMoney}
            disabled={moneyLoading}
            className="rounded-md bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-[var(--accent-secondary)] disabled:opacity-50"
          >
            {moneyLoading ? "Adding..." : "Add Money"}
          </button>
        </div>
      </div>

      {/* Money Transfer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 shadow-sm">
          <h3 className="text-lg font-serif font-semibold mb-6" style={{ fontFamily: 'var(--font-serif)' }}>
            Send Money
          </h3>
          
          {error && (
            <div className="bg-[var(--danger-muted)] border border-[var(--danger)] rounded-lg p-4 text-[var(--danger)] text-sm mb-4">
              {error}
            </div>
          )}
          
          {success && (
            <div className="bg-[var(--success-muted)] border border-[var(--success)] rounded-lg p-4 text-[var(--success)] text-sm mb-4">
              {success}
            </div>
          )}
          
          <div className="space-y-4">
            <div>
              <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">From UPI ID</label>
              <select
                className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50"
                value={transferData.sender_upi}
                onChange={(e) => setTransferData({...transferData, sender_upi: e.target.value})}
              >
                <option value="">Select UPI ID</option>
                {accounts.flatMap(acc => 
                  acc.upi_ids.map(upi => (
                    <option key={upi} value={upi}>{upi} ({acc.bank_name})</option>
                  ))
                )}
              </select>
            </div>
            
            <div>
              <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">To UPI ID</label>
              <input
                className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50"
                type="text"
                placeholder="receiver@PayGuard"
                value={transferData.receiver_upi}
                onChange={(e) => setTransferData({...transferData, receiver_upi: e.target.value})}
              />
            </div>
            
            <div>
              <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Amount (Rs)</label>
              <input
                className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50"
                type="number"
                placeholder="0.00"
                min="1"
                step="0.01"
                value={transferData.amount}
                onChange={(e) => setTransferData({...transferData, amount: e.target.value})}
              />
            </div>
            
            <div>
              <label className="text-xs text-[var(--muted-foreground)] font-semibold mb-2 block">Description (Optional)</label>
              <input
                className="w-full bg-[var(--muted)]/30 border border-[var(--border)] rounded-md px-4 py-3 text-[var(--foreground)] text-sm outline-none focus:border-[var(--accent)]/50"
                type="text"
                placeholder="Payment for..."
                value={transferData.description}
                onChange={(e) => setTransferData({...transferData, description: e.target.value})}
              />
            </div>
            
            <button
              onClick={handleTransfer}
              disabled={transferLoading}
              className="w-full bg-[var(--accent)] text-white hover:bg-[var(--accent-secondary)] font-semibold py-3 rounded-md text-sm transition-all shadow-md disabled:opacity-50"
            >
              {transferLoading ? "Processing..." : "Send Money"}
            </button>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-6 shadow-sm">
          <h3 className="text-lg font-serif font-semibold mb-6" style={{ fontFamily: 'var(--font-serif)' }}>
            Recent Transactions
          </h3>
          
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {transactions.length === 0 ? (
              <p className="text-[var(--muted-foreground)] text-center py-8">No transactions yet</p>
            ) : (
              transactions.map((txn) => (
                <div key={txn.txn_id} className="flex items-center justify-between p-4 bg-[var(--muted)] rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        txn.type === "SENT" ? "bg-[var(--danger-muted)] text-[var(--danger)]" : "bg-[var(--success-muted)] text-[var(--success)]"
                      }`}>
                        {txn.type}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        txn.status === "fraud" ? "bg-[var(--danger-muted)] text-[var(--danger)]" :
                        txn.status === "suspicious" ? "bg-[var(--warning-muted)] text-[var(--warning)]" :
                        "bg-[var(--success-muted)] text-[var(--success)]"
                      }`}>
                        {txn.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm font-mono">
                      {txn.type === "SENT" ? `To: ${txn.receiver_upi}` : `From: ${txn.sender_upi}`}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">{formatDate(txn.timestamp)}</p>
                  </div>
                  <div className="text-right">
                    <p className={`font-serif font-semibold ${
                      txn.type === "SENT" ? "text-[var(--danger)]" : "text-[var(--success)]"
                    }`} style={{ fontFamily: 'var(--font-serif)' }}>
                      {txn.type === "SENT" ? "-" : "+"}{formatAmount(txn.amount)}
                    </p>
                    <p className="text-xs text-[var(--muted-foreground)]">Risk: {Math.round(txn.risk_score * 100)}%</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
