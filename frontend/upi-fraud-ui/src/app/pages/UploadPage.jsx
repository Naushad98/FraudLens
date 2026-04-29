"use client";

import { useRef, useState } from "react";

function formatFileSize(bytes) {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

const COLUMN_HINTS = [
  "Required: any amount-like column such as amount, amt, price, or value",
  "Optional: fraud, class, label, or is_fraud for guided classification",
  "Helpful: transaction city, transaction frequency, IP address, and transaction ID",
];

const PIPELINE_STEPS = [
  "Fraud rows are prioritized first so the dashboard starts surfacing risk faster.",
  "The backend normalizes column names automatically before processing.",
  "Processing continues in the background, so the dashboard can be refreshed live.",
];

export default function UploadPage({
  uploadBusy,
  uploadFeedback,
  totalTransactions,
  onUpload,
  onViewDashboard,
  onDownloadFraud,
}) {
  const inputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragging, setDragging] = useState(false);

  function pickFile(file) {
    if (!file) return;
    setSelectedFile(file);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    pickFile(event.dataTransfer.files?.[0] || null);
  }

  const toneMap = {
    success: "border-[var(--success)] bg-[var(--success-muted)] text-[var(--success)]",
    error: "border-[var(--danger)] bg-[var(--danger-muted)] text-[var(--danger)]",
    info: "border-[var(--accent)] bg-[var(--muted)] text-[var(--foreground)]",
  };

  const statusTone = uploadFeedback?.tone ? toneMap[uploadFeedback.tone] : toneMap.info;

  return (
    <div className="mx-auto max-w-6xl space-y-10 p-8 animate-fade-in">
      <div className="text-center">
        <div className="section-label">
          <span />
          <span className="section-label-text">Statement Intake</span>
          <span />
        </div>
        <h2
          className="mb-3 text-4xl font-semibold text-[var(--foreground)]"
          style={{ fontFamily: "var(--font-serif)" }}
        >
          Upload Transaction Statements
        </h2>
        <p className="mx-auto max-w-2xl text-base text-[var(--muted-foreground)]">
          Drop a CSV export to populate the fraud engine, then keep the dashboard open while background ingestion streams new risk events.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="glass-panel rounded-[28px] p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <p className="small-caps text-[var(--muted-foreground)]">Primary Ingestion</p>
              <h3
                className="mt-2 text-2xl font-semibold text-[var(--foreground)]"
                style={{ fontFamily: "var(--font-serif)" }}
              >
                CSV Statement Upload
              </h3>
            </div>
            <div className="rounded-full border border-[var(--border)] bg-[var(--muted)] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--muted-foreground)]">
              Background Processing
            </div>
          </div>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex min-h-[320px] w-full flex-col items-center justify-center rounded-[26px] border-2 border-dashed px-8 text-center transition-all ${
              dragging
                ? "border-[var(--accent)] bg-[var(--muted)]"
                : "border-[var(--border)] bg-[color:var(--muted)]/45 hover:border-[var(--accent)]/60 hover:bg-[var(--muted)]"
            }`}
          >
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--card)] shadow-soft">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.7">
                <path d="M12 3v12" />
                <path d="m7 8 5-5 5 5" />
                <rect x="3" y="15" width="18" height="6" rx="2" />
              </svg>
            </div>
            <h4
              className="text-2xl font-semibold text-[var(--foreground)]"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              {selectedFile ? selectedFile.name : "Drop a CSV here or browse locally"}
            </h4>
            <p className="mt-3 max-w-xl text-sm leading-7 text-[var(--muted-foreground)]">
              Supported workflow: upload transaction datasets with at least one amount column. Fraud label columns are optional, but they improve startup classification.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                CSV Only
              </span>
              <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                {selectedFile ? formatFileSize(selectedFile.size) : "Select a file"}
              </span>
            </div>
          </button>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => pickFile(event.target.files?.[0] || null)}
          />

          <div className="mt-6 grid gap-4 md:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
              <p className="small-caps text-[var(--muted-foreground)]">Selected Payload</p>
              <div className="mt-4 space-y-3 text-sm text-[var(--foreground)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted-foreground)]">Filename</span>
                  <span className="truncate font-semibold">{selectedFile?.name || "No file selected yet"}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted-foreground)]">File size</span>
                  <span className="font-semibold">{selectedFile ? formatFileSize(selectedFile.size) : "0 KB"}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[var(--muted-foreground)]">Current ledger rows</span>
                  <span className="font-semibold">{totalTransactions.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className={`rounded-2xl border p-5 ${statusTone}`}>
              <p className="small-caps">Latest Status</p>
              <p className="mt-4 text-sm font-semibold leading-6">
                {uploadFeedback?.message || "No upload has been started yet."}
              </p>
              {uploadFeedback?.total ? (
                <p className="mt-3 text-xs font-medium opacity-85">
                  Rows queued: {uploadFeedback.total.toLocaleString()}
                </p>
              ) : null}
              {uploadFeedback?.note ? (
                <p className="mt-2 text-xs leading-5 opacity-85">{uploadFeedback.note}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={!selectedFile || uploadBusy}
              onClick={() => selectedFile && onUpload(selectedFile)}
              className="flex-1 rounded-2xl bg-[var(--accent)] px-5 py-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-secondary)] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {uploadBusy ? "Starting ingestion..." : "Start ingestion"}
            </button>
            <button
              type="button"
              onClick={onViewDashboard}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-5 py-4 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
            >
              Open dashboard
            </button>
          </div>
        </section>

        <section className="space-y-6">
          <div className="glass-panel rounded-[28px] p-6">
            <p className="small-caps text-[var(--muted-foreground)]">Column Hints</p>
            <div className="mt-4 space-y-3">
              {COLUMN_HINTS.map((hint) => (
                <div key={hint} className="flex gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                  <p className="text-sm leading-6 text-[var(--foreground)]">{hint}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-[28px] p-6">
            <p className="small-caps text-[var(--muted-foreground)]">Pipeline Notes</p>
            <div className="mt-4 space-y-4">
              {PIPELINE_STEPS.map((step, index) => (
                <div key={step} className="flex gap-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--muted)] text-xs font-bold text-[var(--accent)]">
                    {index + 1}
                  </div>
                  <p className="pt-1 text-sm leading-6 text-[var(--foreground)]">{step}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-[28px] p-6">
            <p className="small-caps text-[var(--muted-foreground)]">Fraud Report Export</p>
            <h3
              className="mt-3 text-2xl font-semibold text-[var(--foreground)]"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              Download flagged transactions
            </h3>
            <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
              Export the latest fraud-only ledger as a CSV for reporting, audit review, or manual case work.
            </p>
            <button
              type="button"
              onClick={onDownloadFraud}
              className="mt-6 w-full rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-5 py-4 text-sm font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--card)]"
            >
              Download fraud CSV
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
