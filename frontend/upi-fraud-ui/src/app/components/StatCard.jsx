"use client";

export default function StatCard({ label, value, sub, trend, icon, color = "accent" }) {
  const colorMap = {
    accent: {
      icon: "bg-[var(--accent)] text-white",
      value: "text-[var(--foreground)]",
      border: "border-[var(--border)]",
      bg: "bg-[var(--card)]",
    },
    red: {
      icon: "bg-[var(--danger)] text-white",
      value: "text-[var(--danger)]",
      border: "border-[var(--danger)]",
      bg: "bg-[var(--danger-muted)]",
    },
    amber: {
      icon: "bg-[var(--warning)] text-white",
      value: "text-[var(--warning)]",
      border: "border-[var(--warning)]",
      bg: "bg-[var(--warning-muted)]",
    },
    green: {
      icon: "bg-[var(--success)] text-white",
      value: "text-[var(--success)]",
      border: "border-[var(--success)]",
      bg: "bg-[var(--success-muted)]",
    },
    cyan: {
      icon: "bg-[var(--accent)] text-white",
      value: "text-[var(--accent)]",
      border: "border-[var(--accent)]",
      bg: "bg-[var(--card)]",
    },
  };

  const c = colorMap[color] || colorMap.accent;

  return (
    <div className={`${c.bg} border ${c.border} rounded-lg p-5 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 group cursor-default`}>
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-lg ${c.icon} flex items-center justify-center shadow-sm`}>
          {icon}
        </div>
        {trend !== undefined && (
          <span className={`text-[10px] font-semibold px-2 py-1 rounded-md ${
            trend >= 0 ? "bg-[var(--danger-muted)] text-[var(--danger)]" : "bg-[var(--success-muted)] text-[var(--success)]"
          }`}>
            {trend >= 0 ? "↑" : "↓"} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <p className="small-caps text-[var(--muted-foreground)] mb-2">{label}</p>
      <p className={`text-3xl font-serif font-semibold ${c.value} tracking-tight`} style={{ fontFamily: 'var(--font-serif)' }}>{value}</p>
      {sub && <p className="text-xs text-[var(--muted-foreground)] mt-2 font-medium">{sub}</p>}
    </div>
  );
}
