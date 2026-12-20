"use client";

import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ChannelPlatform } from "@prisma/client";
import { Plus, Pencil, Trash2, ExternalLink, ImageUp, KeyRound, Eye, EyeOff, Copy, Save, Lock, LockOpen, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createPage, updatePage, deletePage, createChannel, updateChannel, deleteChannel } from "@/lib/actions/content";
import { setContentVaultPin, verifyContentVaultPin, setChannelCred, revealChannelSecret } from "@/lib/actions/content-vault";
import type { ClientChannelCred } from "@/lib/content/vault";
import { PLATFORM_LABEL } from "@/lib/content/meta";
import { PlatformIcon } from "@/components/content/platform-icon";
import { FacebookChannelButton, FacebookPickDialog } from "@/components/content/facebook-connect";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Channel = { id: string; pageId: string | null; name: string; platform: ChannelPlatform; handle: string | null; logoUrl: string | null; url: string | null; note: string | null; active: boolean; fbPageId?: string | null; fbPageName?: string | null; fbGroups?: string | null; _count?: { contents: number } };
export type FbPick = { pickKey: string; channelName: string; pages: { id: string; name: string }[] } | null;
export type Page = { id: string; name: string; logoUrl: string | null; note: string | null; channels: Channel[] };
export type VaultView = { hasPin: boolean; creds: ClientChannelCred[] };

const PLATFORMS = Object.keys(PLATFORM_LABEL) as ChannelPlatform[];

export function PagesManager({ pages, vault, fbPick, fbReady = false }: { pages: Page[]; vault: VaultView; fbPick?: FbPick; fbReady?: boolean }) {
  const [pageDlg, setPageDlg] = useState<{ open: boolean; editing: Page | null }>({ open: false, editing: null });
  const [chDlg, setChDlg] = useState<{ open: boolean; pageId: string; editing: Channel | null }>({ open: false, pageId: "", editing: null });
  const [pending, start] = useTransition();
  const router = useRouter();

  // Vault: one shared PIN; once unlocked it lives in memory only and powers the
  // inline credential editor in every channel row.
  const [hasPin, setHasPin] = useState(vault.hasPin);
  const [pin, setPin] = useState<string | null>(null);
  const credMap = new Map(vault.creds.map((c) => [c.channelId, c]));

  const totalChannels = pages.reduce((n, p) => n + p.channels.length, 0);

  const delPage = (p: Page) => {
    if (!confirm(`ลบเพจ "${p.name}" และช่องทางทั้งหมด?`)) return;
    start(async () => { try { await deletePage(p.id); toast.success("ลบแล้ว"); router.refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); } });
  };
  const delChannel = (c: Channel) => {
    if (!confirm(`ลบช่องทาง "${PLATFORM_LABEL[c.platform]}"?`)) return;
    start(async () => { try { await deleteChannel(c.id); toast.success("ลบแล้ว"); router.refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); } });
  };

  return (
    <div className="space-y-4">
      <FacebookPickDialog pick={fbPick ?? null} />
      <VaultBar hasPin={hasPin} unlocked={pin !== null} onSetPin={setHasPin} onUnlock={setPin} onLock={() => setPin(null)} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{pages.length} เพจ · {totalChannels} ช่องทาง</p>
        <Button type="button" size="sm" className="gap-1.5" onClick={() => setPageDlg({ open: true, editing: null })}><Plus className="size-4" /> เพิ่มเพจ</Button>
      </div>

      {pages.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-12 text-center text-sm text-muted-foreground">ยังไม่มีเพจ — กด “เพิ่มเพจ” เพื่อเริ่ม</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {pages.map((p) => (
            <div key={p.id} className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
              <div className="flex items-start gap-3">
                <PageLogo page={p} pending={pending} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                      <div className="text-[11px] text-muted-foreground">{p.channels.length} ช่องทาง</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" onClick={() => setPageDlg({ open: true, editing: p })} className="rounded p-1 text-muted-foreground hover:text-foreground"><Pencil className="size-3.5" /></button>
                      <button type="button" onClick={() => delPage(p)} className="rounded p-1 text-muted-foreground hover:text-red-600 dark:text-red-400"><Trash2 className="size-3.5" /></button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1">
                {p.channels.map((c) => (
                  <ChannelRow
                    key={c.id}
                    c={c}
                    cred={credMap.get(c.id)}
                    pin={pin}
                    hasPin={hasPin}
                    fbReady={fbReady}
                    onEdit={() => setChDlg({ open: true, pageId: p.id, editing: c })}
                    onDelete={() => delChannel(c)}
                  />
                ))}
              </div>

              <div className="mt-2">
                <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-[11px]" onClick={() => setChDlg({ open: true, pageId: p.id, editing: null })}><Plus className="size-3.5" /> เพิ่มช่องทาง</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <PageDialog state={pageDlg} onClose={() => setPageDlg({ open: false, editing: null })} pending={pending} start={start} onDone={() => { setPageDlg({ open: false, editing: null }); router.refresh(); }} />
      <ChannelDialog state={chDlg} onClose={() => setChDlg({ open: false, pageId: "", editing: null })} pending={pending} start={start} onDone={() => { setChDlg({ open: false, pageId: "", editing: null }); router.refresh(); }} />
    </div>
  );
}

/* ---------------- Vault: unlock bar + 6-digit PIN input + inline credential row ---------------- */

// Pretty 6-cell OTP-style PIN entry. Controlled: value is the digits typed so far.
function PinInput({ value, onChange, onComplete, disabled }: { value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const cells = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const focus = (i: number) => { if (i >= 0 && i < 6) refs.current[i]?.focus(); };

  const handle = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, "");
    if (!d) { // deletion
      const arr = value.split(""); arr[i] = ""; onChange(arr.join(""));
      return;
    }
    const arr = value.padEnd(6, " ").split("");
    let pos = i;
    for (const ch of d) { if (pos > 5) break; arr[pos] = ch; pos++; }
    const next = arr.join("").replace(/ /g, "").slice(0, 6);
    onChange(next);
    focus(Math.min(pos, 5));
    if (next.length === 6) onComplete?.(next);
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !cells[i]) { focus(i - 1); }
    else if (e.key === "ArrowLeft") focus(i - 1);
    else if (e.key === "ArrowRight") focus(i + 1);
    else if (e.key === "Enter" && value.length === 6) onComplete?.(value);
  };

  return (
    <div className="flex items-center gap-1.5" onPaste={(e) => { e.preventDefault(); handle(0, e.clipboardData.getData("text")); }}>
      {cells.map((c, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={c}
          disabled={disabled}
          inputMode="numeric"
          maxLength={1}
          onChange={(e) => handle(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onFocus={(e) => e.target.select()}
          className={cn(
            "size-10 rounded-lg border bg-card/60 text-center text-lg font-semibold tabular-nums text-foreground caret-emerald-400 transition",
            "border-tint/15 focus:border-emerald-400/70 focus:outline-none focus:ring-2 focus:ring-emerald-400/20",
            c && "border-emerald-400/40",
          )}
        />
      ))}
    </div>
  );
}

function VaultBar({ hasPin, unlocked, onSetPin, onUnlock, onLock }: { hasPin: boolean; unlocked: boolean; onSetPin: (v: boolean) => void; onUnlock: (pin: string) => void; onLock: () => void }) {
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const valid = /^\d{6}$/.test(val);

  const submit = async (pin?: string) => {
    const code = pin ?? val;
    if (!/^\d{6}$/.test(code)) { toast.error("PIN ต้องเป็นตัวเลข 6 หลัก"); return; }
    setBusy(true);
    try {
      if (hasPin) { await verifyContentVaultPin(code); onUnlock(code); toast.success("ปลดล็อกตู้เซฟแล้ว"); }
      else { await setContentVaultPin(code); onSetPin(true); onUnlock(code); toast.success("ตั้ง PIN เรียบร้อย"); }
      setVal("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      setVal("");
    } finally { setBusy(false); }
  };

  return (
    <div className={cn(
      "relative overflow-hidden rounded-2xl border p-4 sm:p-5",
      unlocked
        ? "border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] to-transparent"
        : "border-tint/10 bg-gradient-to-br from-tint/[0.04] to-transparent",
    )}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl ring-1",
            unlocked ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 ring-emerald-500/30" : "bg-tint/5 text-muted-foreground ring-tint/10",
          )}>
            {unlocked ? <LockOpen className="size-5" /> : <Lock className="size-5" />}
          </span>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              ตู้เซฟรหัสช่องทาง
              <span className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-medium",
                unlocked ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-tint/10 text-muted-foreground",
              )}>{unlocked ? "ปลดล็อกแล้ว" : hasPin ? "ล็อกอยู่" : "ยังไม่ตั้ง PIN"}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {unlocked ? "กดไอคอนกุญแจที่ช่องทางเพื่อดู/แก้รหัส · เข้ารหัส AES-256-GCM" : hasPin ? "ใส่ PIN 6 หลักเพื่อดูและแก้รหัสของแต่ละช่องทาง" : "ตั้ง PIN 6 หลักเพื่อเริ่มเก็บ user/รหัสผ่านของแต่ละช่องทาง"}
            </p>
          </div>
        </div>

        {unlocked ? (
          <Button type="button" size="sm" variant="outline" className="gap-1.5 border-emerald-500/30 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/10" onClick={onLock}>
            <Lock className="size-4" /> ล็อกตู้เซฟ
          </Button>
        ) : (
          <div className="flex items-center gap-2.5">
            <PinInput value={val} onChange={setVal} onComplete={(v) => submit(v)} disabled={busy} />
            <Button type="button" size="sm" className="gap-1.5" onClick={() => submit()} disabled={busy || !valid}>
              <KeyRound className="size-4" /> {hasPin ? "ปลดล็อก" : "ตั้ง PIN"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ChannelRow({ c, cred, pin, hasPin, fbReady, onEdit, onDelete }: { c: Channel; cred?: ClientChannelCred; pin: string | null; hasPin: boolean; fbReady?: boolean; onEdit: () => void; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [username, setUsername] = useState(cred?.username ?? "");
  const [password, setPassword] = useState("");
  const [note, setNote] = useState(cred?.note ?? "");
  const [pwTouched, setPwTouched] = useState(false);
  const [hasSecret, setHasSecret] = useState(!!cred?.hasSecret);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const unlocked = pin !== null;

  const reveal = async () => {
    if (show) { setShow(false); return; }
    if (!unlocked) return;
    setBusy(true);
    try { const { secret } = await revealChannelSecret(c.id, pin); setPassword(secret); setPwTouched(false); setShow(true); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    finally { setBusy(false); }
  };

  const copy = async () => {
    if (!unlocked) return;
    try {
      let pw = password;
      if (!pwTouched && hasSecret) { const r = await revealChannelSecret(c.id, pin); pw = r.secret; setPassword(pw); }
      await navigator.clipboard.writeText(pw);
      toast.success("คัดลอกรหัสแล้ว");
    } catch (e) { toast.error(e instanceof Error ? e.message : "คัดลอกไม่ได้"); }
  };

  const save = async () => {
    if (!unlocked) return;
    setBusy(true);
    try {
      const res = await setChannelCred(pin, c.id, { username, note, secret: password }, pwTouched);
      setHasSecret(res.cred.hasSecret);
      setPwTouched(false);
      toast.success("บันทึกรหัสแล้ว");
    } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    finally { setBusy(false); }
  };

  return (
    <div className={cn("rounded-lg border bg-tint/[0.02]", expanded ? "border-tint/20" : "border-tint/10")}>
      <div className="group flex items-center gap-2.5 px-2.5 py-1.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-tint/5"><PlatformIcon platform={c.platform} className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-medium text-foreground">{PLATFORM_LABEL[c.platform]}</div>
          <div className="truncate text-[10px] text-muted-foreground">{c.handle ? c.handle : "— ไม่ระบุ handle —"}</div>
        </div>
        {c.url && <a href={c.url.startsWith("http") ? c.url : `https://${c.url}`} target="_blank" rel="noopener noreferrer" className="shrink-0 text-muted-foreground hover:text-sky-600 dark:text-sky-300"><ExternalLink className="size-3.5" /></a>}
        <button type="button" onClick={() => setExpanded((v) => !v)} title="รหัสผ่าน / ตู้เซฟ"
          className={cn("flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 transition", hasSecret ? "text-emerald-600 dark:text-emerald-400 hover:text-emerald-600 dark:text-emerald-300" : "text-muted-foreground hover:text-foreground")}>
          <KeyRound className="size-3.5" />
          <ChevronDown className={cn("size-3 transition-transform", expanded && "rotate-180")} />
        </button>
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
          <button type="button" onClick={onEdit} className="rounded p-1 text-muted-foreground hover:text-foreground"><Pencil className="size-3" /></button>
          <button type="button" onClick={onDelete} className="rounded p-1 text-muted-foreground hover:text-red-600 dark:text-red-400"><Trash2 className="size-3" /></button>
        </div>
      </div>

      {c.platform === "FACEBOOK" && (
        <div className="px-2.5 pb-1.5">
          <FacebookChannelButton channelId={c.id} fbPageId={c.fbPageId ?? null} fbPageName={c.fbPageName ?? null} fbGroups={c.fbGroups ?? null} fbReady={fbReady ?? false} />
        </div>
      )}

      {expanded && (
        <div className="border-t border-tint/10 p-2.5">
          {!unlocked ? (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Lock className="size-3.5" /> {hasPin ? "ใส่ PIN ตู้เซฟด้านบนเพื่อดู/กรอกรหัส" : "ตั้ง PIN ตู้เซฟด้านบนก่อนเริ่มเก็บรหัส"}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username / อีเมลที่ใช้ล็อกอิน" className="h-8 text-xs" />
              <div className="relative">
                <Input type={show ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); setPwTouched(true); }}
                  placeholder={hasSecret && !pwTouched ? "•••••• (มีรหัสอยู่ — กดตาเพื่อดู)" : "รหัสผ่าน"} className="h-8 pr-14 text-xs" />
                <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  <button type="button" onClick={reveal} disabled={busy} className="text-muted-foreground hover:text-foreground" title="ดูรหัส">{show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
                  {hasSecret && <button type="button" onClick={copy} className="text-muted-foreground hover:text-foreground" title="คัดลอก"><Copy className="size-3.5" /></button>}
                </div>
              </div>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="โน๊ต (เช่น 2FA, อีเมลกู้รหัส, เบอร์ผูก ฯลฯ)" className="text-xs" />
              <div className="flex justify-end">
                <Button type="button" size="sm" className="h-7 gap-1 px-2 text-[11px]" onClick={save} disabled={busy}><Save className="size-3.5" /> บันทึกรหัส</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PageLogo({ page, pending }: { page: Page; pending: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/content/pages/${page.id}/logo`, { method: "POST", body: fd });
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || "อัปโหลดไม่สำเร็จ"); }
      toast.success("เปลี่ยนโลโก้แล้ว");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "ล้มเหลว");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="shrink-0 text-center">
      {page.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={page.logoUrl} alt="" className="size-12 rounded-xl border border-tint/10 object-cover" />
      ) : (
        <span className="flex size-12 items-center justify-center rounded-xl border border-tint/10 bg-tint/5 text-lg font-semibold text-muted-foreground">{page.name[0]?.toUpperCase() ?? "?"}</span>
      )}
      <button type="button" onClick={() => ref.current?.click()} disabled={pending || uploading} className="mt-1 inline-flex items-center gap-0.5 text-[10px] text-muted-foreground hover:text-muted-foreground">
        <ImageUp className="size-3" /> {uploading ? "..." : "เปลี่ยนโลโก้"}
      </button>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
    </div>
  );
}

function PageDialog({ state, onClose, pending, start, onDone }: { state: { open: boolean; editing: Page | null }; onClose: () => void; pending: boolean; start: (cb: () => void) => void; onDone: () => void }) {
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [lastKey, setLastKey] = useState<string | null>(null);
  const key = state.editing?.id ?? "new";
  if (state.open && lastKey !== key) { setLastKey(key); setName(state.editing?.name ?? ""); setNote(state.editing?.note ?? ""); }
  if (!state.open && lastKey !== null) setLastKey(null);

  const submit = () => {
    if (!name.trim()) { toast.error("กรอกชื่อเพจ"); return; }
    start(async () => {
      try {
        if (state.editing) await updatePage(state.editing.id, { name, note: note || null });
        else await createPage({ name, note: note || null });
        toast.success("บันทึกแล้ว");
        onDone();
      } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  return (
    <Dialog open={state.open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader><DialogTitle>{state.editing ? "แก้ไขเพจ" : "เพิ่มเพจ"}</DialogTitle></DialogHeader>
        <div className="space-y-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อเพจ / แบรนด์ เช่น 1ManCompany" autoFocus />
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="หมายเหตุ (ไม่บังคับ)" />
          {!state.editing && <p className="text-[11px] text-muted-foreground">บันทึกแล้วค่อยกด “เปลี่ยนโลโก้” ที่การ์ดเพจเพื่ออัปโหลดรูป</p>}
        </div>
        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ChannelDialog({ state, onClose, pending, start, onDone }: { state: { open: boolean; pageId: string; editing: Channel | null }; onClose: () => void; pending: boolean; start: (cb: () => void) => void; onDone: () => void }) {
  const [platform, setPlatform] = useState<ChannelPlatform>("FACEBOOK");
  const [handle, setHandle] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [active, setActive] = useState(true);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const key = state.editing?.id ?? `new-${state.pageId}`;
  if (state.open && lastKey !== key) {
    setLastKey(key);
    setPlatform(state.editing?.platform ?? "FACEBOOK");
    setHandle(state.editing?.handle ?? "");
    setUrl(state.editing?.url ?? "");
    setNote(state.editing?.note ?? "");
    setActive(state.editing?.active ?? true);
  }
  if (!state.open && lastKey !== null) setLastKey(null);

  const submit = () => {
    const pageId = state.editing?.pageId ?? state.pageId;
    start(async () => {
      try {
        const payload = { pageId, name: PLATFORM_LABEL[platform], platform, handle: handle || null, logoUrl: null, url: url || null, note: note || null, active };
        if (state.editing) await updateChannel(state.editing.id, payload);
        else await createChannel(payload);
        toast.success("บันทึกแล้ว");
        onDone();
      } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  return (
    <Dialog open={state.open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader><DialogTitle>{state.editing ? "แก้ไขช่องทาง" : "เพิ่มช่องทาง"}</DialogTitle></DialogHeader>
        <div className="space-y-2">
          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">แพลตฟอร์ม</div>
            <Select value={platform} onValueChange={(v) => setPlatform(v as ChannelPlatform)}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{PLATFORMS.map((p) => <SelectItem key={p} value={p}>{PLATFORM_LABEL[p]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="รหัส / handle เช่น @codelabs (ไม่บังคับ)" />
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ลิงก์ช่องทาง / URL (ไม่บังคับ)" />
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="หมายเหตุ (ไม่บังคับ)" />
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-emerald-500" /> ใช้งานอยู่
          </label>
        </div>
        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
