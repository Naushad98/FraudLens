"use client";

export default function RiskScore({ score = 0, size = "md" }) {
  const pct = Math.round(score * 100);
  const isHigh = pct > 75;
  const isMed = pct > 50;

  const color = isHigh ? "var(--danger)" : isMed ? "var(--warning)" : "var(--success)";
  const label = isHigh ? "High Risk" : isMed ? "Medium" : "Low Risk";
  const bgColor = isHigh ? "bg-[var(--danger-muted)] border-[var(--danger)]" : isMed ? "bg-[var(--warning-muted)] border-[var(--warning)]" : "bg-[var(--success-muted)] border-[var(--success)]";
  const textColor = isHigh ? "text-[var(--danger)]" : isMed ? "text-[var(--warning)]" : "text-[var(--success)]";

  const r = size === "sm" ? 28 : 36;
  const cx = r + 8;
  const cy = r + 8;
  const circ = 2 * Math.PI * r;
  const svgSize = (r + 8) * 2;

  return (
    <div className={`inline-flex flex-col items-center gap-1.5 px-3 py-2 rounded-lg border ${bgColor}`}>
      <svg width={svgSize} height={svgSize} viewBox={`0 0 ${svgSize} ${svgSize}`}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth="5" />
        <circle
          cx={cx} cy={cy} r={r} fill="none"
          stroke={color} strokeWidth="5"
          strokeDasharray={`${(pct / 100) * circ} ${circ}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ transition: "stroke-dasharray 0.8s cubic-bezier(0.4,0,0.2,1)" }}
        />
        <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fill={color} fontSize={size === "sm" ? "13" : "15"} fontWeight="600" fontFamily="var(--font-serif)">
          {pct}%
        </text>
      </svg>
      <span className={`small-caps ${textColor}`}>{label}</span>
    </div>
  );
}
