"use client";

import { useEffect, useMemo, useState } from "react";

function formatAmount(value) {
  return `Rs ${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function BankingWorkspace({ user, apiFetch, onDataChanged }) {
  const [accounts, setAccounts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);
  const [addMoneyLoading, setAddMoneyLoading] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [receiverLookup, setReceiverLookup] = useState(null);
  const [receiverLookupError, setReceiverLookupError] = useState("");
  const [transferData, setTransferData] = useState({
    sender_upi: "",
    receiver_upi: "",
    amount: "",
    description: "",
  });
  const [addMoneyData, setAddMoneyData] = useState({
    account_id: "",
    amount: "",
    description: "Added money from linked bank account",
  });

  const totalBalance = useMemo(
    () => accounts.reduce((sum, account) => sum + Number(account.balance || 0), 0),
    [accounts],
  );

  const primaryUpi = accounts[0]?.upi_ids?.[0] || (user?.username ? `${user.username}@PayGuard` : "");

  useEffect(() => {
    void loadBankingData();
    // Initial banking load is intentionally run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const receiverUpi = transferData.receiver_upi.trim();

    if (!receiverUpi) {
      setReceiverLookup(null);
      setReceiverLookupError("");
      setLookupLoading(false);
      return undefined;
    }

    const timeoutId = window.setTimeout(async () => {
      try {
        setLookupLoading(true);
        setReceiverLookupError("");
        const payload = await apiFetch(`/upi/lookup/?upi_id=${encodeURIComponent(receiverUpi)}`);
        setReceiverLookup(payload.receiver || null);
      } catch (lookupError) {
        setReceiverLookup(null);
        const message = lookupError instanceof Error ? lookupError.message : "";
        if (message === "Receiver UPI ID not found") {
          setReceiverLookupError("No user was found for this UPI ID.");
        } else if (message) {
          setReceiverLookupError(message);
          setError(message);
        }
      } finally {
        setLookupLoading(false);
      }
    }, 450);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [apiFetch, transferData.receiver_upi]);

  async function loadBankingData() {
    try {
      setLoading(true);
      const [accountsPayload, historyPayload] = await Promise.all([
        apiFetch("/accounts/"),
        apiFetch("/history/?page_size=12"),
      ]);

      const nextAccounts = accountsPayload.accounts || [];
      setAccounts(nextAccounts);
      setTransactions(historyPayload.transactions || []);

      if (nextAccounts.length > 0) {
        const defaultUpi = nextAccounts[0]?.upi_ids?.[0] || "";
        setTransferData((current) => ({
          ...current,
          sender_upi: current.sender_upi || defaultUpi,
        }));
        setAddMoneyData((current) => ({
          ...current,
          account_id: current.account_id || String(nextAccounts[0].id),
        }));
      }

      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the banking workspace.");
    } finally {
      setLoading(false);
    }
  }

  async function handleTransfer() {
    if (!transferData.sender_upi || !transferData.receiver_upi || !transferData.amount) {
      setError("Please fill in every required transfer field.");
      return;
    }

    if (Number(transferData.amount) <= 0) {
      setError("Transfer amount must be greater than zero.");
      return;
    }

    if (!receiverLookup || !receiverLookup.upi_id) {
      setError("Enter a valid receiver UPI ID to fetch the receiver details first.");
      return;
    }

    try {
      setTransferLoading(true);
      setError("");
      setSuccess("");
      const payload = await apiFetch("/transfer/", {
        method: "POST",
        body: JSON.stringify(transferData),
      });

      setSuccess(`Transfer completed successfully. Reference: ${payload.transaction.txn_id}`);
      setTransferData((current) => ({
        ...current,
        receiver_upi: "",
        amount: "",
        description: "",
      }));
      setReceiverLookup(null);
      setReceiverLookupError("");
      await loadBankingData();
      onDataChanged?.();
    } catch (transferError) {
      setError(transferError instanceof Error ? transferError.message : "Transfer failed.");
    } finally {
      setTransferLoading(false);
    }
  }

  async function handleAddMoney() {
    if (!addMoneyData.account_id || !addMoneyData.amount) {
      setError("Please select an account and enter an amount.");
      return;
    }

    if (Number(addMoneyData.amount) <= 0) {
      setError("Added amount must be greater than zero.");
      return;
    }

    try {
      setAddMoneyLoading(true);
      setError("");
      setSuccess("");
      const payload = await apiFetch("/accounts/add-money/", {
        method: "POST",
        body: JSON.stringify(addMoneyData),
      });

      setSuccess(`Money added successfully. New available balance: ${formatAmount(payload.new_balance)}`);
      setAddMoneyData((current) => ({ ...current, amount: "" }));
      await loadBankingData();
      onDataChanged?.();
    } catch (moneyError) {
      setError(moneyError instanceof Error ? moneyError.message : "Add money failed.");
    } finally {
      setAddMoneyLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
          <p className="text-[var(--muted-foreground)]">Loading your PayGuard banking workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-8 animate-fade-in">
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="glass-panel rounded-[28px] p-7">
          <div className="section-label">
            <span />
            <span className="section-label-text">Banking</span>
            <span />
          </div>
          <h2 className="mt-4 text-4xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
            Welcome, {user?.full_name || user?.username || "PayGuard User"}
          </h2>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--muted-foreground)]">
            Add money, review your available balance, and send payments through your PayGuard UPI handle.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Available Balance</p>
              <p className="mt-3 text-3xl font-semibold text-[var(--success)]" style={{ fontFamily: "var(--font-serif)" }}>
                {formatAmount(totalBalance)}
              </p>
            </div>
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Primary UPI</p>
              <p className="mt-3 break-all font-mono text-sm text-[var(--foreground)]">{primaryUpi}</p>
            </div>
            <div className="rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Accounts</p>
              <p className="mt-3 text-3xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                {accounts.length}
              </p>
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-[28px] p-7">
          <p className="small-caps text-[var(--muted-foreground)]">Account Profile</p>
          <h3 className="mt-3 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
            {user?.full_name || user?.username || "PayGuard User"}
          </h3>
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">Username</p>
              <p className="mt-2 text-sm text-[var(--foreground)]">{user?.username || "-"}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">Email</p>
              <p className="mt-2 break-all text-sm text-[var(--foreground)]">{user?.email || "-"}</p>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">PayGuard UPI</p>
              <p className="mt-2 break-all font-mono text-sm text-[var(--foreground)]">{primaryUpi}</p>
            </div>
          </div>
        </section>
      </div>

      {error ? (
        <div className="rounded-2xl border border-[var(--danger)] bg-[var(--danger-muted)] p-4 text-sm text-[var(--danger)]">
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="rounded-2xl border border-[var(--success)] bg-[var(--success-muted)] p-4 text-sm text-[var(--success)]">
          {success}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-soft">
          <p className="small-caps text-[var(--muted-foreground)]">Add Money</p>
          <h3 className="mt-3 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
            Credit money to your account
          </h3>
          <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
            Select an account, add funds, and the new balance will appear instantly in both banking and statements.
          </p>

          <div className="mt-6 grid gap-4">
            <select
              className="input-field w-full px-4 py-3 text-sm"
              value={addMoneyData.account_id}
              onChange={(event) => setAddMoneyData((current) => ({ ...current, account_id: event.target.value }))}
            >
              <option value="">Select account</option>
              {accounts.map((account) => (
                <option key={account.id} value={String(account.id)}>
                  {account.bank_name} ({account.account_number})
                </option>
              ))}
            </select>
            <input
              className="input-field w-full px-4 py-3 text-sm"
              type="number"
              min="1"
              step="0.01"
              placeholder="Amount"
              value={addMoneyData.amount}
              onChange={(event) => setAddMoneyData((current) => ({ ...current, amount: event.target.value }))}
            />
            <input
              className="input-field w-full px-4 py-3 text-sm"
              type="text"
              placeholder="Added money from linked bank account"
              value={addMoneyData.description}
              onChange={(event) => setAddMoneyData((current) => ({ ...current, description: event.target.value }))}
            />
            <button
              type="button"
              onClick={handleAddMoney}
              disabled={addMoneyLoading}
              className="rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-secondary)] disabled:opacity-60"
            >
              {addMoneyLoading ? "Adding money..." : "Add Money"}
            </button>
          </div>
        </section>

        <section className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-soft">
          <p className="small-caps text-[var(--muted-foreground)]">Send Money</p>
          <h3 className="mt-3 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
            Transfer through PayGuard UPI
          </h3>

          <div className="mt-6 grid gap-4">
            <select
              className="input-field w-full px-4 py-3 text-sm"
              value={transferData.sender_upi}
              onChange={(event) => setTransferData((current) => ({ ...current, sender_upi: event.target.value }))}
            >
              <option value="">Select sender UPI</option>
              {accounts.flatMap((account) =>
                (account.upi_ids || []).map((upi) => (
                  <option key={upi} value={upi}>
                    {upi}
                  </option>
                )),
              )}
            </select>
            <input
              className="input-field w-full px-4 py-3 text-sm"
              type="text"
              placeholder="receiver@PayGuard"
              value={transferData.receiver_upi}
              onChange={(event) => {
                setError("");
                setSuccess("");
                setReceiverLookup(null);
                setReceiverLookupError("");
                setTransferData((current) => ({ ...current, receiver_upi: event.target.value }));
              }}
            />
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">Receiver Details</p>
              {lookupLoading ? (
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">Fetching receiver details...</p>
              ) : receiverLookup ? (
                <div className="mt-3 space-y-2 text-sm text-[var(--foreground)]">
                  <p>
                    <span className="text-[var(--muted-foreground)]">Name:</span> {receiverLookup.full_name}
                  </p>
                  <p>
                    <span className="text-[var(--muted-foreground)]">UPI:</span> {receiverLookup.upi_id}
                  </p>
                  <p>
                    <span className="text-[var(--muted-foreground)]">Bank:</span> {receiverLookup.bank_name}
                  </p>
                </div>
              ) : receiverLookupError ? (
                <p className="mt-2 text-sm text-[var(--danger)]">{receiverLookupError}</p>
              ) : (
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                  Enter the receiver UPI ID and we will fetch the receiver profile before payment.
                </p>
              )}
            </div>
            <input
              className="input-field w-full px-4 py-3 text-sm"
              type="number"
              min="1"
              step="0.01"
              placeholder="Amount"
              value={transferData.amount}
              onChange={(event) => setTransferData((current) => ({ ...current, amount: event.target.value }))}
            />
            <input
              className="input-field w-full px-4 py-3 text-sm"
              type="text"
              placeholder="Description"
              value={transferData.description}
              onChange={(event) => setTransferData((current) => ({ ...current, description: event.target.value }))}
            />
            <button
              type="button"
              onClick={handleTransfer}
              disabled={transferLoading}
              className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-4 py-3 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--background)] disabled:opacity-60"
            >
              {transferLoading ? "Processing transfer..." : "Send Money"}
            </button>
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="space-y-6">
          {accounts.map((account) => (
            <div key={account.id} className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-6 shadow-soft">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="small-caps text-[var(--muted-foreground)]">{account.bank_name}</p>
                  <h3 className="mt-2 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                    {formatAmount(account.balance)}
                  </h3>
                </div>
                <span className={`rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-[0.2em] ${account.is_active ? "bg-[var(--success-muted)] text-[var(--success)]" : "bg-[var(--danger-muted)] text-[var(--danger)]"}`}>
                  {account.is_active ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="mt-5 space-y-3 text-sm">
                <div>
                  <p className="small-caps text-[var(--muted-foreground)]">Account Number</p>
                  <p className="mt-1 font-mono text-[var(--foreground)]">{account.account_number}</p>
                </div>
                <div>
                  <p className="small-caps text-[var(--muted-foreground)]">Available Balance</p>
                  <p className="mt-1 text-[var(--foreground)]">{formatAmount(account.balance)}</p>
                </div>
                <div>
                  <p className="small-caps text-[var(--muted-foreground)]">UPI IDs</p>
                  <div className="mt-2 space-y-2">
                    {(account.upi_ids || []).map((upi) => (
                      <p key={upi} className="rounded-xl border border-[var(--border)] bg-[var(--muted)] px-3 py-2 font-mono text-[var(--foreground)]">
                        {upi}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-7 shadow-soft">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="small-caps text-[var(--muted-foreground)]">Recent Activity</p>
              <h3 className="mt-2 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                Latest transactions
              </h3>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {transactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--muted)] px-5 py-12 text-center text-sm text-[var(--muted-foreground)]">
                No transactions yet. Add money or send a payment to create your first statement entry.
              </div>
            ) : (
              transactions.map((txn) => (
                <div key={txn.txn_id} className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/55 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] ${txn.type === "SENT" ? "bg-[var(--danger-muted)] text-[var(--danger)]" : "bg-[var(--success-muted)] text-[var(--success)]"}`}>
                          {txn.type}
                        </span>
                        <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] ${txn.status === "fraud" ? "bg-[var(--danger-muted)] text-[var(--danger)]" : txn.status === "suspicious" ? "bg-[var(--warning-muted)] text-[var(--warning)]" : "bg-[var(--muted)] text-[var(--muted-foreground)]"}`}>
                          {txn.status}
                        </span>
                      </div>
                      <p className="mt-3 text-sm text-[var(--foreground)]">
                        {txn.type === "SENT" ? `To ${txn.receiver_upi}` : `From ${txn.sender_upi}`}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted-foreground)]">{formatDate(txn.timestamp)}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-lg font-semibold ${txn.type === "SENT" ? "text-[var(--danger)]" : "text-[var(--success)]"}`} style={{ fontFamily: "var(--font-serif)" }}>
                        {txn.type === "SENT" ? "-" : "+"}
                        {formatAmount(txn.amount)}
                      </p>
                      <p className="text-xs text-[var(--muted-foreground)]">Risk {Math.round((txn.risk_score || 0) * 100)}%</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
