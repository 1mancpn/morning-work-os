export function ProgressRing({
  value,
  size = 120,
  stroke = 10,
  label,
  sublabel,
}: {
  value: number; // 0-100
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = c - (pct / 100) * c;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.85 0.15 85)" />
            <stop offset="100%" stopColor="oklch(0.75 0.2 30)" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="oklch(1 0 0 / 6%)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#ringGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center leading-none">
        <div className={`text-2xl font-bold tabular-nums ${pct >= 100 ? "text-emerald-600 dark:text-emerald-300" : pct > 0 ? "text-foreground" : "text-muted-foreground"}`}>
          {Math.round(pct)}%
        </div>
        {label && <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>}
        {sublabel && <div className="mt-0.5 text-[10px] text-muted-foreground">{sublabel}</div>}
      </div>
    </div>
  );
}
