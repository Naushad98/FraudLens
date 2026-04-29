"use client";

import { useState } from "react";

const API_BASE = "http://127.0.0.1:8000/api";

function formatAmount(amount) {
  return `Rs ${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function StatementsPage({ transactions, user, getAccessToken, onDownloadFraud, onImported }) {
  const uploadedStatementRows = transactions
    .filter((txn) => String(txn.txn_id || txn.id).startsWith("STMT"))
    .slice(0, 20);
  const appTransactions = transactions
    .filter((txn) => !String(txn.txn_id || txn.id).startsWith("STMT"))
    .slice(0, 20);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [importFeedback, setImportFeedback] = useState("");
  const [importError, setImportError] = useState("");
  const [activeList, setActiveList] = useState("uploaded");
  const [statementMeta, setStatementMeta] = useState(null);

  function getStatementDirection(txn) {
    if (txn.transaction_type === "REFUND") return "Credit";
    if (txn.transaction_type === "PAYMENT") return "Debit";
    return "Entry";
  }

  function getStatementParty(txn, role) {
    const direction = getStatementDirection(txn);
    if (direction === "Credit") {
      return role === "sender" ? (txn.sender_upi || "Counterparty") : "Statement Account";
    }
    if (direction === "Debit") {
      return role === "sender" ? "Statement Account" : (txn.receiver_upi || "Counterparty");
    }
    return role === "sender" ? (txn.sender_upi || "Statement Entry") : (txn.receiver_upi || "Statement Entry");
  }

  async function readUploadResponse(response) {
    const contentType = response.headers.get("content-type") || "";
    const responseText = await response.text();
    let payload = {};

    try {
      payload = responseText ? JSON.parse(responseText) : {};
    } catch {
      payload = {};
    }

    if (!response.ok) {
      if (payload.error || payload.detail) {
        throw new Error(payload.error || payload.detail);
      }

      if (responseText.trim().startsWith("<!DOCTYPE") || responseText.trim().startsWith("<html")) {
        throw new Error(`The backend returned an HTML error page. [${response.status} ${contentType || "unknown"}]`);
      }

      const snippet = responseText.trim().slice(0, 180);
      throw new Error(
        `Statement import failed. [${response.status} ${contentType || "unknown"}]${snippet ? ` ${snippet}` : ""}`,
      );
    }

    if (!contentType.toLowerCase().includes("application/json")) {
      if (responseText.trim().startsWith("<!DOCTYPE") || responseText.trim().startsWith("<html")) {
        throw new Error(`The backend returned an HTML error page. [${response.status} ${contentType || "unknown"}]`);
      }
      throw new Error(`Unexpected response type from backend. [${response.status} ${contentType || "unknown"}]`);
    }

    return payload;
  }

  function buildStatementFormData(file) {
    const formData = new FormData();
    formData.append("file", file);
    return formData;
  }

  async function postStatementFile(token, file) {
    const response = await fetch(`${API_BASE}/statement-upload/?t=${Date.now()}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      body: buildStatementFormData(file),
    });

    return readUploadResponse(response);
  }

  async function handleDownloadStatement() {
    try {
      const token = await getAccessToken();
      const response = await fetch(`${API_BASE}/history/download/`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error("Statement download failed");
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const fileNameMatch = disposition.match(/filename="([^"]+)"/);
      const fileName = fileNameMatch?.[1] || "payguard-statement.csv";
      const fileUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = fileUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(fileUrl);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Statement download failed");
    }
  }

  async function handleImportStatement() {
    if (!selectedFile) {
      setImportError("Please choose a statement file first.");
      return;
    }

    try {
      setUploadBusy(true);
      setImportError("");
      setImportFeedback("");
      const freshToken = await getAccessToken();
      const payload = await postStatementFile(freshToken, selectedFile);

      setImportFeedback(
        `${payload.message} Detected account ${payload.detected_account_number || "not available"} with balance ${payload.detected_balance || "0"}.`,
      );
      setStatementMeta({
        customerName: payload.detected_customer_name || "",
        accountNumber: payload.detected_account_number || "",
        balance: payload.detected_balance || "0",
        sourceType: payload.source_type || "Statement",
      });
      setSelectedFile(null);
      onImported?.();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Statement import failed.";
      setImportError(message);
    } finally {
      setUploadBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-8 animate-fade-in">
      <section className="relative overflow-hidden rounded-[32px] border border-[var(--border)] bg-[var(--card)] p-8 shadow-soft">
        <div className="absolute inset-x-0 top-0 h-32 bg-[radial-gradient(circle_at_top_right,rgba(249,115,22,0.18),transparent_48%)]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="section-label">
              <span />
              <span className="section-label-text">Statements</span>
              <span />
            </div>
            <h2 className="mt-4 text-4xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
              Download records from inside PayGuard
            </h2>
            <p className="mt-3 text-base leading-7 text-[var(--muted-foreground)]">
              Import your original bank statement, keep uploaded statement rows separate from PayGuard in-app activity,
              and download the records you need from one place.
            </p>

            <div className="mt-6 rounded-[24px] border border-[var(--border)] bg-[var(--muted)]/45 p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Import Bank Statement</p>
              <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                Upload the original statement file. PayGuard will skip summary lines automatically,
                detect the transaction header row, and import only the actual transaction rows.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="input-field w-full px-4 py-3 text-sm"
                  onChange={(event) => {
                    const nextFile = event.target.files?.[0] || null;
                    setSelectedFile(nextFile);
                    setImportError("");
                    setImportFeedback(nextFile ? `Selected file: ${nextFile.name}` : "");
                  }}
                />
                <button
                  type="button"
                  onClick={handleImportStatement}
                  disabled={uploadBusy}
                  className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-secondary)] disabled:opacity-60"
                >
                  {uploadBusy ? "Importing..." : "Import Statement"}
                </button>
              </div>
              {importFeedback ? <p className="mt-3 text-sm text-[var(--success)]">{importFeedback}</p> : null}
              {importError ? <p className="mt-3 text-sm text-[var(--danger)]">{importError}</p> : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleDownloadStatement}
              className="rounded-2xl bg-[var(--accent)] px-5 py-4 text-left text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-secondary)]"
            >
              <span className="block text-[10px] uppercase tracking-[0.24em] text-white/70">Account Statement</span>
              <span className="mt-2 block">Download latest CSV</span>
            </button>

            <button
              type="button"
              onClick={onDownloadFraud}
              className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-5 py-4 text-left text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--background)]"
            >
              <span className="block text-[10px] uppercase tracking-[0.24em] text-[var(--muted-foreground)]">Fraud Export</span>
              <span className="mt-2 block">Download risk report</span>
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-7 shadow-soft">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="small-caps text-[var(--muted-foreground)]">Statement Activity</p>
              <h3 className="mt-2 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                Separate uploaded CSV rows and app transactions
              </h3>
            </div>
            <div className="flex rounded-2xl border border-[var(--border)] bg-[var(--muted)] p-1">
              <button
                type="button"
                onClick={() => setActiveList("uploaded")}
                className={`rounded-2xl px-4 py-2 text-xs font-semibold transition-colors ${
                  activeList === "uploaded"
                    ? "bg-[var(--card)] text-[var(--foreground)] shadow-soft"
                    : "text-[var(--muted-foreground)]"
                }`}
              >
                Uploaded CSV
              </button>
              <button
                type="button"
                onClick={() => setActiveList("app")}
                className={`rounded-2xl px-4 py-2 text-xs font-semibold transition-colors ${
                  activeList === "app"
                    ? "bg-[var(--card)] text-[var(--foreground)] shadow-soft"
                    : "text-[var(--muted-foreground)]"
                }`}
              >
                App Transactions
              </button>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {activeList === "uploaded" ? (
              uploadedStatementRows.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--muted)] px-5 py-10 text-center text-sm text-[var(--muted-foreground)]">
                  No imported statement rows are available yet. Upload a bank statement to see detected rows here.
                </div>
              ) : (
                uploadedStatementRows.map((txn) => (
                  <div key={txn.txn_id || txn.id} className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/55 p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                            {getStatementDirection(txn)}
                          </span>
                          <span className="text-xs font-mono text-[var(--muted-foreground)]">
                            {txn.txn_id || txn.id}
                          </span>
                        </div>
                        <p className="mt-3 text-sm font-semibold text-[var(--foreground)]">
                          {txn.description || "Imported bank statement entry"}
                        </p>
                        <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                          {getStatementParty(txn, "sender")} to {getStatementParty(txn, "receiver")}
                        </p>
                        <p className="mt-1 text-xs text-[var(--muted-foreground)]">{formatDate(txn.timestamp)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                          {formatAmount(txn.amount)}
                        </p>
                        <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted-foreground)]">{txn.status}</p>
                      </div>
                    </div>
                  </div>
                ))
              )
            ) : appTransactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--muted)] px-5 py-8 text-center text-sm text-[var(--muted-foreground)]">
                No PayGuard in-app transactions are available yet.
              </div>
            ) : (
              appTransactions.map((txn) => (
                <div key={txn.txn_id || txn.id} className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/55 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[var(--foreground)]">
                        {txn.sender_upi || "PayGuard"} to {txn.receiver_upi || user?.username}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted-foreground)]">{formatDate(txn.timestamp)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                        {formatAmount(txn.amount)}
                      </p>
                      <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted-foreground)]">{txn.status}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="space-y-6">
          <div className="rounded-[28px] border border-[var(--border)] bg-[var(--card)] p-7 shadow-soft">
            <p className="small-caps text-[var(--muted-foreground)]">Imported Statement</p>
            <h3 className="mt-3 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
              {statementMeta?.customerName || "Original bank statement"}
            </h3>
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">
              {statementMeta?.sourceType ? `${statementMeta.sourceType} file detected` : "Uploaded file details will appear here after import."}
            </p>
            {statementMeta?.accountNumber ? (
              <div className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-4 py-4">
                <p className="small-caps text-[var(--muted-foreground)]">Statement Account Number</p>
                <p className="mt-2 font-mono text-sm text-[var(--foreground)]">{statementMeta.accountNumber}</p>
              </div>
            ) : null}

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-4 py-4">
                <p className="small-caps text-[var(--muted-foreground)]">Imported Rows</p>
                <p className="mt-2 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                  {uploadedStatementRows.length}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-4 py-4">
                <p className="small-caps text-[var(--muted-foreground)]">Detected Balance</p>
                <p className="mt-2 text-2xl font-semibold text-[var(--foreground)]" style={{ fontFamily: "var(--font-serif)" }}>
                  {statementMeta?.balance ? formatAmount(statementMeta.balance) : "Rs 0.00"}
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-4 py-4">
              <p className="small-caps text-[var(--muted-foreground)]">View Mode</p>
              <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                Uploaded CSV rows are shown as original statement entries. They do not depend on the logged-in username,
                and they stay separate from PayGuard app transactions.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
