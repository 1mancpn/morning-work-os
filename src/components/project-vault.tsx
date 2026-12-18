"use client";

import { useState, useTransition } from "react";
import { KeyRound, Lock, LockOpen, Plus, Trash2, Eye, EyeOff, Copy, ExternalLink, ShieldCheck, Pencil, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setVaultPin, verifyVaultPin, addVaultEntry, updateVaultEntry, revealVaultSecret, deleteVaultEntry } from "@/lib/actions/vault";
import type { ClientVaultEntry } from "@/lib/vault";
import { cn, formatThaiDateShort, formatTime } from "@/lib/utils";
import { toast } from "sonner";

export type VaultLogItem = { action: string; user: string | null; at: string; label?: string };

const ACTION_LABEL: Record<string, string> = {
  "vault.set-pin": "ตั้งรหัส",
  "vault.unlock": "ปลดล็อก",
  "vault.add": "เพิ่มรายการ",
  "vault.update": "แก้ไขรายการ",
  "vault.reveal": "เปิดดูรหัส",
  "vault.delete": "ลบรายการ",
};

export function ProjectVault({
  projectId,
  hasPin: initialHasPin,
  entries: initialEntries,
  canEdit,
  log = [],
}: {
  projectId: string;
  hasPin: boolean;
  entries: ClientVaultEntry[];
  canEdit: boolean;
  log?: VaultLogItem[];
}) {
  const [hasPin, setHasPin] = useState(initialHasPin);
  const [entries, setEntries] = useState<ClientVaultEntry[]>(initialEntries);
  const [pin, setPin] = useState<string | null>(null); // in-memory only after unlock
  const [pending, start] = useTransition();

  const unlocked = pin !== null;

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success(`คัดลอก${label}แล้ว`)).catch(() => toast.error("คัดลอกไม่สำเร็จ"));
  };

  return (
    <section className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-300" /> ตู้เซฟรหัส
          <span className="text-[11px] font-normal text-muted-foreground">(เข้ารหัส · ต้องใส่รหัสเพื่อดู · บันทึกการเข้าถึง)</span>
        </h3>
        {hasPin && (
          unlocked ? (
            <button type="button" onClick={() => setPin(null)} className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/20">
              <LockOpen className="size-3.5" /> ปลดล็อกอยู่ · กดเพื่อล็อก
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground">
              <Lock className="size-3.5" /> ล็อกอยู่
            </span>
          )
        )}
      </div>

      {!hasPin ? (
        <SetPinForm
          canEdit={canEdit}
          pending={pending}
          onSet={(p) =>
            start(async () => {
              try {
                await setVaultPin(projectId, p);
                setHasPin(true);
                setPin(p);
                toast.success("ตั้งรหัสตู้เซฟแล้ว");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "ล้มเหลว");
              }
            })
          }
        />
      ) : !unlocked ? (
        <UnlockForm
          pending={pending}
          onUnlock={(p) =>
            start(async () => {
              try {
                await verifyVaultPin(projectId, p);
                setPin(p);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "รหัสไม่ถูกต้อง");
              }
            })
          }
        />
      ) : (
        <div className="space-y-2">
          {entries.length === 0 && <p className="rounded-lg border border-dashed border-tint/10 bg-tint/[0.02] py-6 text-center text-sm text-muted-foreground">ยังไม่มีรายการในตู้เซฟ</p>}
          {entries.map((e) => (
            <VaultRow
              key={e.id}
              entry={e}
              canEdit={canEdit}
              pending={pending}
              onCopy={copy}
              onReveal={() =>
                revealVaultSecret(projectId, e.id, pin).then((r) => r.secret).catch((err) => {
                  toast.error(err instanceof Error ? err.message : "ดูรหัสไม่สำเร็จ");
                  return null;
                })
              }
              onSave={(data, changeSecret) =>
                new Promise<boolean>((resolve) =>
                  start(async () => {
                    try {
                      const r = await updateVaultEntry(projectId, pin, e.id, data, changeSecret);
                      setEntries((list) => list.map((x) => (x.id === e.id ? r.entry : x)));
                      toast.success("บันทึกแล้ว");
                      resolve(true);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "ล้มเหลว");
                      resolve(false);
                    }
                  }),
                )
              }
              onDelete={() =>
                start(async () => {
                  try {
                    await deleteVaultEntry(projectId, e.id);
                    setEntries((list) => list.filter((x) => x.id !== e.id));
                    toast.success("ลบแล้ว");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "ล้มเหลว");
                  }
                })
              }
            />
          ))}

          {canEdit && (
            <AddEntryForm
              pending={pending}
              onAdd={(entry) =>
                start(async () => {
                  try {
                    const r = await addVaultEntry(projectId, pin, entry);
                    setEntries((list) => [...list, r.entry]);
                    toast.success("เพิ่มรายการแล้ว");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "ล้มเหลว");
                  }
                })
              }
            />
          )}
        </div>
      )}

      {hasPin && log.length > 0 && <AccessLog log={log} />}
    </section>
  );
}

function AccessLog({ log }: { log: VaultLogItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4 border-t border-tint/10 pt-3">
      <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground">
        <History className="size-3.5" /> บันทึกการเข้าถึง ({log.length}) {open ? "▲" : "▼"}
      </button>
      {open && (
        <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
          {log.map((l, i) => (
            <div key={i} className="flex items-center justify-between gap-2 rounded-md bg-tint/[0.02] px-2 py-1 text-[11px]">
              <span className="text-muted-foreground">{ACTION_LABEL[l.action] ?? l.action}{l.label ? ` · ${l.label}` : ""}</span>
              <span className="shrink-0 text-muted-foreground">{l.user ?? "—"} · {formatThaiDateShort(l.at)} {formatTime(l.at)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SetPinForm({ canEdit, pending, onSet }: { canEdit: boolean; pending: boolean; onSet: (pin: string) => void }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  if (!canEdit) return <p className="text-sm text-muted-foreground">ยังไม่ได้ตั้งรหัสตู้เซฟ (ผู้ดูแลโปรเจกต์เป็นผู้ตั้ง)</p>;
  return (
    <div className="max-w-sm space-y-2">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><KeyRound className="size-3.5" /> ตั้งรหัสเปิดตู้เซฟ (4–64 ตัว · แนะนำให้ตั้งเป็นวลียาว ๆ จะปลอดภัยกว่า PIN ตัวเลข)</p>
      <Input type="password" value={p1} onChange={(e) => setP1(e.target.value)} placeholder="รหัสตู้เซฟ" maxLength={64} />
      <Input type="password" value={p2} onChange={(e) => setP2(e.target.value)} placeholder="ยืนยันรหัส" maxLength={64} />
      <Button
        type="button"
        size="sm"
        disabled={pending || p1.length < 4}
        onClick={() => { if (p1 !== p2) { toast.error("รหัสไม่ตรงกัน"); return; } onSet(p1); }}
      >
        ตั้งรหัส
      </Button>
    </div>
  );
}

function UnlockForm({ pending, onUnlock }: { pending: boolean; onUnlock: (pin: string) => void }) {
  const [p, setP] = useState("");
  return (
    <form className="flex max-w-sm items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (p.length >= 4) onUnlock(p); }}>
      <div className="flex-1">
        <label className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3.5" /> ใส่รหัสเพื่อเปิดดู</label>
        <Input type="password" value={p} onChange={(e) => setP(e.target.value)} placeholder="รหัสตู้เซฟ" maxLength={64} autoFocus />
      </div>
      <Button type="submit" size="sm" disabled={pending || p.length < 4}>ปลดล็อก</Button>
    </form>
  );
}

type EntryData = { label: string; username: string; url: string; note: string; secret: string };

function VaultRow({
  entry,
  canEdit,
  pending,
  onReveal,
  onSave,
  onDelete,
  onCopy,
}: {
  entry: ClientVaultEntry;
  canEdit: boolean;
  pending: boolean;
  onReveal: () => Promise<string | null>;
  onSave: (data: EntryData, changeSecret: boolean) => Promise<boolean>;
  onDelete: () => void;
  onCopy: (text: string, label: string) => void;
}) {
  const [secret, setSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);

  const toggle = async () => {
    if (secret !== null) { setSecret(null); return; }
    setLoading(true);
    const s = await onReveal();
    setLoading(false);
    if (s !== null) setSecret(s);
  };

  if (editing) {
    return (
      <EntryForm
        isEdit
        initial={{ label: entry.label, username: entry.username, url: entry.url, note: entry.note }}
        pending={pending}
        onCancel={() => setEditing(false)}
        onSubmit={async (data, changeSecret) => { const ok = await onSave(data, changeSecret); if (ok) setEditing(false); }}
      />
    );
  }

  return (
    <div className="rounded-lg border border-tint/10 bg-card/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <KeyRound className="size-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
            <span className="truncate">{entry.label}</span>
          </div>
          {entry.username && (
            <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="text-muted-foreground">user:</span>
              <span className="truncate font-mono">{entry.username}</span>
              <button type="button" onClick={() => onCopy(entry.username, "ชื่อผู้ใช้")} className="text-muted-foreground hover:text-foreground"><Copy className="size-3" /></button>
            </div>
          )}
          {entry.url && (
            <a href={entry.url.startsWith("http") ? entry.url : `https://${entry.url}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-xs text-sky-600 dark:text-sky-300 hover:underline">
              <ExternalLink className="size-3 shrink-0" /> <span className="truncate">{entry.url}</span>
            </a>
          )}
          {entry.note && <p className="mt-1 text-xs text-muted-foreground">{entry.note}</p>}
        </div>
        {canEdit && (
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => setEditing(true)} disabled={pending} className="rounded p-1 text-muted-foreground transition hover:text-foreground" aria-label="แก้ไข"><Pencil className="size-3.5" /></button>
            <button type="button" onClick={onDelete} disabled={pending} className="rounded p-1 text-muted-foreground transition hover:text-red-600 dark:text-red-400" aria-label="ลบ"><Trash2 className="size-4" /></button>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <code className="flex-1 truncate rounded bg-black/30 px-2 py-1.5 font-mono text-xs text-foreground">
          {secret !== null ? (secret || "(ว่าง)") : "••••••••••"}
        </code>
        {entry.hasSecret ? (
          <>
            <button type="button" onClick={toggle} disabled={loading} className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1.5 text-[11px] text-muted-foreground transition hover:bg-tint/10">
              {secret !== null ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />} {loading ? "..." : secret !== null ? "ซ่อน" : "ดูรหัส"}
            </button>
            {secret !== null && (
              <button type="button" onClick={() => onCopy(secret, "รหัส")} className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1.5 text-[11px] text-muted-foreground transition hover:bg-tint/10"><Copy className="size-3.5" /> คัดลอก</button>
            )}
          </>
        ) : (
          <span className="text-[11px] text-muted-foreground">ไม่มีรหัส</span>
        )}
      </div>
    </div>
  );
}

function EntryForm({
  isEdit,
  initial,
  pending,
  onSubmit,
  onCancel,
}: {
  isEdit?: boolean;
  initial?: { label: string; username: string; url: string; note: string };
  pending: boolean;
  onSubmit: (data: EntryData, changeSecret: boolean) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState(initial?.label ?? "");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [secret, setSecret] = useState("");
  const [show, setShow] = useState(false);

  return (
    <div className="space-y-2 rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
      <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ชื่อรายการ (เช่น Server SSH, DB Prod, Email)" autoFocus />
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ชื่อผู้ใช้ / user (ไม่บังคับ)" />
        <div className="flex items-center gap-1">
          <Input type={show ? "text" : "password"} value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={isEdit ? "รหัสผ่าน (เว้นว่าง = ไม่เปลี่ยน)" : "รหัสผ่าน / secret"} />
          <button type="button" onClick={() => setShow((v) => !v)} className="shrink-0 rounded-md border border-tint/10 bg-tint/5 p-2 text-muted-foreground hover:text-foreground">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
        </div>
      </div>
      <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ลิงก์ / host (ไม่บังคับ)" />
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="หมายเหตุ (ไม่บังคับ)" />
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onCancel}>ยกเลิก</Button>
        <Button
          type="button"
          size="sm"
          disabled={pending || !label.trim()}
          onClick={() => onSubmit({ label, username, url, note, secret }, isEdit ? secret.length > 0 : true)}
        >
          {pending ? "กำลังบันทึก..." : "บันทึก"}
        </Button>
      </div>
    </div>
  );
}

function AddEntryForm({ pending, onAdd }: { pending: boolean; onAdd: (entry: EntryData) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" className="mt-1 gap-1.5" onClick={() => setOpen(true)}>
        <Plus className="size-4" /> เพิ่มรหัส
      </Button>
    );
  }
  return <EntryForm pending={pending} onCancel={() => setOpen(false)} onSubmit={(data) => { onAdd(data); setOpen(false); }} />;
}
