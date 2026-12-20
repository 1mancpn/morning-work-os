"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safeRehypePlugins } from "@/lib/safe-markdown";
import { Pencil, ShieldCheck, Users, Plus, CalendarClock, ChevronRight, Video, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { CustomerReviewersEditor } from "@/components/projects/customer-reviewers-editor";
import { RichEditor } from "@/components/common/rich-editor";
import { ProjectVault } from "@/components/projects/project-vault";
import { markdownImg } from "@/components/common/zoomable-image";
import type { ClientVaultEntry } from "@/lib/vault";
import { updateProjectDoc } from "@/lib/actions/projects";
import { cn, formatThaiDate } from "@/lib/utils";
import { toast } from "sonner";

// One meeting occurrence inside the "ประชุม" note tab (stored as a JSON array
// under the "meeting" key of the notes blob — no schema change needed).
type MeetingEntry = { id: string; title: string; date: string; content: string; mode: string }; // mode: "online" | "onsite" | ""
function parseMeetingEntries(value: string | undefined): MeetingEntry[] {
  if (!value) return [];
  try {
    const a = JSON.parse(value);
    if (Array.isArray(a)) return a.filter((x) => x && typeof x.id === "string").map((x) => ({ id: x.id, title: x.title ?? "", date: x.date ?? "", content: x.content ?? "", mode: x.mode ?? "" }));
  } catch {}
  return [];
}

// online/onsite chip — used in the create form, list cards, and view dialog.
const MODE_META: Record<string, { label: string; cls: string }> = {
  online: { label: "ออนไลน์", cls: "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-200" },
  onsite: { label: "ออนไซต์", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" },
};
const stripHtml = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const SECTIONS = [
  { key: "general", label: "ทั่วไป" },
  { key: "docs", label: "เอกสาร" },
  { key: "meeting", label: "ประชุม" },
  { key: "present", label: "นำเสนอ" },
  { key: "system", label: "ระบบ" },
  { key: "design", label: "ดีไซน์" },
  { key: "test", label: "ทดสอบ" },
  { key: "uat", label: "UAT" },
  { key: "prod", label: "Production" },
];

const VAULT_KEY = "vault";

const proseCls =
  "prose dark:prose-invert prose-sm max-w-none prose-p:my-2 prose-headings:mt-3 prose-pre:bg-black/30 prose-li:my-0.5 [&_mark]:rounded [&_mark]:bg-amber-300/30 [&_mark]:px-0.5";

function parse(value: string | null): Record<string, string> {
  if (!value) return {};
  try {
    const o = JSON.parse(value);
    if (o && typeof o === "object" && !Array.isArray(o)) return o as Record<string, string>;
  } catch {}
  return { general: value }; // legacy plain markdown → goes under "ทั่วไป"
}

export function ProjectNoteTabs({
  projectId,
  slug,
  activeSection,
  value,
  canEdit,
  vault,
  customerReviewers = [],
}: {
  projectId: string;
  slug: string;
  activeSection?: string;
  value: string | null;
  canEdit: boolean;
  vault?: { hasPin: boolean; entries: ClientVaultEntry[]; log?: { action: string; user: string | null; at: string; label?: string }[] };
  customerReviewers?: string[];
}) {
  const [data, setData] = useState<Record<string, string>>(() => parse(value));
  // active section is URL-driven (own page per note tab): /projects/<slug>/note/<key>
  const validKeys = new Set<string>([...SECTIONS.map((s) => s.key), VAULT_KEY]);
  const active = activeSection && validKeys.has(activeSection) && (activeSection !== VAULT_KEY || vault) ? activeSection : "general";
  const hrefFor = (key: string) => (key === "general" ? `/projects/${slug}/note` : `/projects/${slug}/note/${key}`);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const current = data[active] ?? "";

  const save = () => {
    const next = { ...data, [active]: draft };
    start(async () => {
      try {
        await updateProjectDoc(projectId, "notes", JSON.stringify(next));
        setData(next);
        setEditing(false);
        toast.success("บันทึกแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  // Save one section's value without touching the single-doc `editing` flow
  // (used by the meeting-list tab, which manages its own array).
  const saveSection = (key: string, value: string) => {
    const next = { ...data, [key]: value };
    start(async () => {
      try {
        await updateProjectDoc(projectId, "notes", JSON.stringify(next));
        setData(next);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const hasData = (key: string) => {
    const v = data[key];
    if (!v) return false;
    if (key === "meeting") return parseMeetingEntries(v).length > 0;
    return !!v.trim();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5 border-b border-tint/10 pb-2">
        {SECTIONS.map((s) => (
          <Link
            key={s.key}
            href={hrefFor(s.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors",
              active === s.key ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
            )}
          >
            {s.label}
            {hasData(s.key) && <span className="size-1.5 rounded-full bg-emerald-400" />}
          </Link>
        ))}
        {vault && (
          <Link
            href={hrefFor(VAULT_KEY)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors",
              active === VAULT_KEY ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
            )}
          >
            <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-300" /> ตู้เซฟรหัส
            {vault.entries.length > 0 && <span className="rounded-full bg-tint/10 px-1.5 text-[10px] tabular-nums text-muted-foreground">{vault.entries.length}</span>}
          </Link>
        )}
      </div>

      {active === "uat" && (
        <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
          <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><Users className="size-4 text-sky-600 dark:text-sky-300" /> รายชื่อลูกค้าผู้ตรวจ (UAT)</div>
          <p className="mb-2.5 text-xs text-muted-foreground">เพิ่มชื่อลูกค้าที่จะกดตรวจรับ — โผล่เป็น dropdown ในตารางลิงก์แชร์ (แบบแก้ไขได้) ให้ลูกค้าเลือกชื่อก่อนกดผ่าน/ไม่ผ่าน</p>
          <CustomerReviewersEditor projectId={projectId} reviewers={customerReviewers} canEdit={canEdit} />
        </div>
      )}

      {active === VAULT_KEY && vault ? (
        <ProjectVault projectId={projectId} hasPin={vault.hasPin} entries={vault.entries} canEdit={canEdit} log={vault.log} />
      ) : active === "meeting" ? (
        <MeetingNotes projectId={projectId} slug={slug} value={data.meeting} canEdit={canEdit} pending={pending} onSave={(v) => saveSection("meeting", v)} />
      ) : editing ? (
        <div className="space-y-2">
          <RichEditor value={draft} onChange={setDraft} uploadUrl={`/api/projects/${projectId}/images`} fileUploadUrl={`/api/projects/${projectId}/files`} />
          <div className="flex items-center justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)} disabled={pending}>ยกเลิก</Button>
            <Button type="button" size="sm" onClick={save} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
          </div>
        </div>
      ) : (
        <div>
          {canEdit && (
            <div className="mb-2 flex justify-end">
              <button type="button" onClick={() => { setDraft(current); setEditing(true); }} className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-tint/10">
                <Pencil className="size-3" /> แก้ไข
              </button>
            </div>
          )}
          {current.trim() ? (
            <div className={proseCls}>
              <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={safeRehypePlugins} components={{ img: markdownImg("my-2 max-h-96 rounded-lg border border-tint/10") }}>{current}</ReactMarkdown>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">ยังไม่มีข้อมูลในหัวข้อนี้ — เก็บ IP / ลิงก์ไฟล์ / diagram / รายละเอียดระบบ</p>
          )}
        </div>
      )}
    </div>
  );
}

// "ประชุม" tab — a list of meeting occurrences (add / click to view+edit / delete),
// persisted as a JSON array under the notes "meeting" key.
function MeetingNotes({
  projectId,
  slug,
  value,
  canEdit,
  pending,
  onSave,
}: {
  projectId: string;
  slug: string;
  value: string | undefined;
  canEdit: boolean;
  pending: boolean;
  onSave: (json: string) => void;
}) {
  const entries = parseMeetingEntries(value);
  const [editing, setEditing] = useState<MeetingEntry | null>(null);
  const [isNew, setIsNew] = useState(false);

  const persist = (next: MeetingEntry[]) => onSave(JSON.stringify(next));
  const openNew = () => { setEditing({ id: crypto.randomUUID(), title: "", date: "", content: "", mode: "" }); setIsNew(true); };
  const openEdit = (e: MeetingEntry) => { setEditing({ ...e }); setIsNew(false); };
  const saveEntry = () => {
    if (!editing) return;
    const e = { ...editing, title: editing.title.trim() || "การประชุม" };
    persist(isNew ? [e, ...entries] : entries.map((x) => (x.id === e.id ? e : x)));
    setEditing(null);
  };

  const sorted = [...entries].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  return (
    <div className="space-y-2">
      {canEdit && (
        <div className="flex justify-end">
          <Button type="button" size="sm" className="gap-1.5" onClick={openNew}><Plus className="size-4" /> เพิ่มการประชุม</Button>
        </div>
      )}

      {sorted.length === 0 ? (
        <p className="rounded-lg border border-dashed border-tint/10 py-8 text-center text-sm text-muted-foreground">ยังไม่มีบันทึกการประชุม — กด “เพิ่มการประชุม” เพื่อเริ่ม</p>
      ) : (
        <div className="space-y-1.5">
          {sorted.map((e) => {
            const preview = stripHtml(e.content);
            return (
              <button key={e.id} type="button" onClick={() => openEdit(e)} className="flex w-full items-start gap-3 rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2.5 text-left transition hover:border-tint/20 hover:bg-tint/[0.04]">
                <CalendarClock className="mt-0.5 size-4 shrink-0 text-sky-600 dark:text-sky-300" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">{e.title}</span>
                    {e.date && <span className="shrink-0 text-[11px] text-muted-foreground">{formatThaiDate(new Date(e.date))}</span>}
                    {e.mode && MODE_META[e.mode] && <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-px text-[10px] font-medium", MODE_META[e.mode].cls)}>{MODE_META[e.mode].label}</span>}
                  </div>
                  {preview && <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{preview}</p>}
                </div>
                <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              </button>
            );
          })}
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <div className="flex items-start justify-between gap-2 pr-6">
              <DialogTitle className="min-w-0 break-words">{isNew ? "เพิ่มการประชุม" : editing?.title || "รายละเอียดการประชุม"}</DialogTitle>
              {!isNew && editing && (
                <Link href={`/projects/${slug}/note-meeting/${editing.id}`} className="inline-flex shrink-0 items-center gap-1 text-xs font-normal text-sky-600 hover:underline dark:text-sky-300">
                  เปิดหน้าเต็ม <ChevronRight className="size-3.5" />
                </Link>
              )}
            </div>
          </DialogHeader>
          {editing && (isNew ? (
            <div className="space-y-3">
              <Input value={editing.title} onChange={(ev) => setEditing({ ...editing, title: ev.target.value })} placeholder="หัวข้อการประชุม เช่น ประชุม Kickoff" />
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">วันที่ประชุม</div>
                <DateTimePicker value={editing.date ? new Date(editing.date) : null} onChange={(d) => setEditing({ ...editing, date: d ? d.toISOString() : "" })} />
              </div>
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">รูปแบบ</div>
                <div className="flex gap-2">
                  {(["online", "onsite"] as const).map((m) => (
                    <button key={m} type="button" onClick={() => setEditing({ ...editing, mode: editing.mode === m ? "" : m })}
                      className={cn("inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition", editing.mode === m ? MODE_META[m].cls : "border-tint/15 text-muted-foreground hover:bg-tint/5")}>
                      {m === "online" ? <Video className="size-4" /> : <MapPin className="size-4" />} {MODE_META[m].label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">รายละเอียด / สรุปการประชุม</div>
                <RichEditor value={editing.content} onChange={(html) => setEditing({ ...editing, content: html })} uploadUrl={`/api/projects/${projectId}/images`} fileUploadUrl={`/api/projects/${projectId}/files`} />
              </div>
            </div>
          ) : (
            // view-only — edit/delete happens on the full page ("เปิดหน้าเต็ม")
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><CalendarClock className="size-4 shrink-0 text-sky-600 dark:text-sky-300" />{editing.date ? formatThaiDate(new Date(editing.date)) : "ไม่ระบุวันที่"}</span>
                {editing.mode && MODE_META[editing.mode] && <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", MODE_META[editing.mode].cls)}>{editing.mode === "online" ? <Video className="size-3" /> : <MapPin className="size-3" />}{MODE_META[editing.mode].label}</span>}
              </div>
              <div className={cn(proseCls, "break-words [overflow-wrap:anywhere]")}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={safeRehypePlugins} components={{ img: markdownImg("my-2 max-h-96 rounded-lg border border-tint/10") }}>{editing.content || "—"}</ReactMarkdown>
              </div>
            </div>
          ))}
          <DialogFooter className="sm:justify-end">
            {isNew ? (
              <>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)} disabled={pending}>ยกเลิก</Button>
                {canEdit && <Button type="button" size="sm" onClick={saveEntry} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>}
              </>
            ) : (
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)} disabled={pending}>ปิด</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
