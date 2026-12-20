"use client";

export function GuestNameBar({ value, onChange, reviewers = [] }: { value: string; onChange: (v: string) => void; reviewers?: string[] }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-tint/10 bg-tint/[0.03] px-3 py-2 text-sm">
      <span className="text-xs text-muted-foreground">ตรวจ/คอมเมนต์ในชื่อ:</span>
      {reviewers.length > 0 ? (
        // Team-defined list of customer reviewers — pick who you are before reviewing.
        <select
          value={reviewers.includes(value) ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-tint/10 bg-background px-2.5 py-1 text-sm outline-none focus:border-tint/30"
        >
          <option value="">— เลือกชื่อ —</option>
          {reviewers.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="ชื่อของคุณ (เช่น คุณA จาก ACME)"
          className="min-w-0 flex-1 rounded-md border border-tint/10 bg-background px-2.5 py-1 text-sm outline-none focus:border-tint/30"
          maxLength={80}
        />
      )}
    </div>
  );
}
