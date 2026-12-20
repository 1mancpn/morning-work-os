"use client";

import { useEffect, useMemo, useState } from "react";
import { Layers, ExternalLink, Lock, KeyRound, Eye, EyeOff, Copy, Check, Timer, Rocket } from "lucide-react";
import { cn, formatThaiDate } from "@/lib/utils";
import type { ShareSysInfoPublic } from "@/lib/projects/share-system-info";
import { TechChip } from "@/components/share/tech-icons";

type RevealedCred = { id: string; label: string; username: string; password: string };

export function ShareSystemPanel({
  token,
  info,
  goLiveDate,
  liveAt = null,
}: {
  token: string;
  info: ShareSysInfoPublic;
  goLiveDate: string | null;
  liveAt?: string | null;
}) {
  return (
    <section className="mt-4 space-y-4 rounded-2xl border border-tint/10 bg-tint/[0.02] p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Layers className="size-4 text-muted-foreground" /> ข้อมูลระบบ
      </div>

      {liveAt ? <LiveBadge at={liveAt} /> : goLiveDate ? <Countdown target={goLiveDate} /> : null}

      {info.stack.length > 0 && (
        <div>
          <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Tech Stack</div>
          <div className="flex flex-wrap gap-1.5">
            {info.stack.map((s) => (
              <TechChip key={s} label={s} />
            ))}
          </div>
        </div>
      )}

      {(info.feUrl || info.beUrl) && (
        <div>
          <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">ลิงก์เข้าระบบ</div>
          <div className="flex flex-wrap gap-2">
            {info.feUrl && <LinkButton href={info.feUrl} label="หน้าบ้าน (เว็บไซต์)" />}
            {info.beUrl && <LinkButton href={info.beUrl} label="หลังบ้าน (Admin)" />}
          </div>
        </div>
      )}

      {(info.hasPin || info.creds.length > 0) && <Credentials token={token} info={info} />}
    </section>
  );
}

function LinkButton({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg border border-tint/10 bg-tint/5 px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-tint/10"
    >
      <ExternalLink className="size-3.5" /> {label}
    </a>
  );
}

// Once the Go-Live task is done, the system is live — celebrate it instead of counting.
function LiveBadge({ at }: { at: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] p-3 text-sm font-medium text-emerald-700 dark:text-emerald-300">
      <Rocket className="size-4" /> ขึ้นระบบ (Go-live) แล้ว เมื่อ {formatThaiDate(new Date(at))}
    </div>
  );
}

function Countdown({ target }: { target: string }) {
  const targetMs = useMemo(() => new Date(target).getTime(), [target]);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now == null) return null; // avoid hydration mismatch — render only on client
  const diff = targetMs - now;
  const past = diff <= 0;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / 86400000);
  const h = Math.floor((abs % 86400000) / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const s = Math.floor((abs % 60000) / 1000);
  const cell = (v: number, l: string) => (
    <div className="flex flex-col items-center rounded-lg border border-tint/10 bg-background/60 px-2.5 py-1.5 tabular-nums">
      <span className="text-lg font-bold leading-none text-foreground">{String(v).padStart(2, "0")}</span>
      <span className="mt-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">{l}</span>
    </div>
  );
  return (
    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] p-3">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <Timer className="size-3.5" /> {past ? "เลยกำหนด Go-Live มาแล้ว" : "นับถอยหลังสู่ Go-Live"}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {cell(d, "วัน")}
        {cell(h, "ชม.")}
        {cell(m, "นาที")}
        {cell(s, "วินาที")}
      </div>
    </div>
  );
}

function Credentials({ token, info }: { token: string; info: ShareSysInfoPublic }) {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creds, setCreds] = useState<RevealedCred[] | null>(null);

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/share/${token}/system-secrets`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "เปิดดูไม่สำเร็จ");
      setCreds(data.creds ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "เปิดดูไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Lock className="size-3" /> รหัสเข้าระบบ
      </div>
      {creds ? (
        creds.length === 0 ? (
          <p className="rounded-lg border border-dashed border-tint/10 px-3 py-3 text-center text-xs text-muted-foreground">ยังไม่มีรายการรหัสในระบบ</p>
        ) : (
          <div className="space-y-2">
            {creds.map((c) => (
              <CredRow key={c.id} c={c} />
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2 rounded-lg border border-tint/10 bg-background/40 p-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <KeyRound className="size-3.5" /> ใส่ PIN {info.hasPin ? "" : "(ยังไม่ตั้ง)"} เพื่อดูรหัส
          </div>
          <div className="flex flex-1 items-center gap-2">
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
              onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
              inputMode="numeric"
              placeholder="••••"
              className="w-24 rounded-lg border border-tint/15 bg-background px-3 py-1.5 text-center text-sm tracking-[0.3em] outline-none focus:border-tint/40"
            />
            <button
              type="button"
              onClick={submit}
              disabled={loading || pin.length < 4}
              className="rounded-lg border border-tint/15 bg-tint/10 px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-tint/20 disabled:opacity-40"
            >
              {loading ? "กำลังตรวจ…" : "เปิดดู"}
            </button>
          </div>
        </div>
      )}
      {error && <p className="mt-1.5 text-xs text-red-600 dark:text-red-300">{error}</p>}
    </div>
  );
}

function CredRow({ c }: { c: RevealedCred }) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState<"user" | "pass" | null>(null);
  const copy = (which: "user" | "pass", value: string) => {
    navigator.clipboard?.writeText(value).then(() => {
      setCopied(which);
      setTimeout(() => setCopied(null), 1200);
    });
  };
  return (
    <div className="rounded-lg border border-tint/10 bg-background/40 p-2.5">
      <div className="text-xs font-semibold text-foreground">{c.label}</div>
      <div className="mt-1.5 grid gap-1 text-xs">
        <Field label="ผู้ใช้" value={c.username} onCopy={() => copy("user", c.username)} copied={copied === "user"} />
        <Field
          label="รหัสผ่าน"
          value={show ? c.password : "••••••••"}
          mono
          onCopy={() => copy("pass", c.password)}
          copied={copied === "pass"}
          extra={
            <button type="button" onClick={() => setShow((v) => !v)} className="text-muted-foreground hover:text-foreground" aria-label={show ? "ซ่อน" : "แสดง"}>
              {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          }
        />
      </div>
    </div>
  );
}

function Field({ label, value, onCopy, copied, mono, extra }: { label: string; value: string; onCopy: () => void; copied: boolean; mono?: boolean; extra?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 shrink-0 text-muted-foreground">{label}</span>
      <span className={cn("min-w-0 flex-1 truncate text-foreground", mono && "font-mono")}>{value}</span>
      {extra}
      <button type="button" onClick={onCopy} className="text-muted-foreground hover:text-foreground" aria-label="คัดลอก">
        {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}
