"use client";

export default function RiskBadge({ status }) {
  const map = {
    fraud: {
      label: "Fraud",
      className: "bg-[var(--danger-muted)] text-[var(--danger)] border-[var(--danger)]",
      dot: "bg-[var(--danger)]",
    },
    suspicious: {
      label: "Suspicious",
      className: "bg-[var(--warning-muted)] text-[var(--warning)] border-[var(--warning)]",
      dot: "bg-[var(--warning)]",
    },
    safe: {
      label: "Safe",
      className: "bg-[var(--success-muted)] text-[var(--success)] border-[var(--success)]",
      dot: "bg-[var(--success)]",
    },
  };

  const s = map[status] || map.safe;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${s.className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}
