"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Rocket, ChevronDown, ChevronRight, ArrowUpCircle, CheckCircle2, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { ChecklistEditor, parseChecklist, checklistProgress, type ChecklistItem, type ChecklistMember } from "@/components/common/checklist-editor";
import { updateProjectDoc } from "@/lib/actions/projects";
import { cn, formatThaiDateShort, formatTime } from "@/lib/utils";
import { toast } from "sonner";

type Round = { id: string; title: string; date: string; features: string; createdAt: string; pre: ChecklistItem[]; post: ChecklistItem[] };


const PRE_DEFAULTS = [
  "โค้ดผ่าน review / merge เรียบร้อย",
  "รันเทสผ่าน (unit / e2e)",
  "backup ฐานข้อมูลก่อน deploy",
  "เตรียม migration (ถ้ามี)",
  "แจ้งทีมก่อนขึ้นระบบ",
  "เตรียมแผน rollback",
];
const POST_DEFAULTS = [
  "Smoke test บน production",
  "เช็ค error log / monitoring",
  "ทดสอบฟีเจอร์ที่อัปเดตบน production จริง",
  "แจ้งทีม/ผู้เกี่ยวข้องว่าขึ้นเสร็จ",
  "ปิด / อัปเดต ticket ที่เกี่ยวข้อง",
];
const seedItems = (texts: string[]): ChecklistItem[] => texts.map((text) => ({ id: crypto.randomUUID(), text, done: false, reviewers: [] }));

// A round is "deployed/finished" once every pre- AND post-deploy item is ticked.
function roundDone(r: Round): boolean {
  const p = checklistProgress(r.pre);
  const q = checklistProgress(r.post);
  return p.total + q.total > 0 && p.done === p.total && q.done === q.total;
}
// Sort by deploy date ascending — nearest/overdue first; undated rounds last.
function byDeployDate(a: Round, b: Round): number {
  const ta = a.date ? Date.parse(a.date) : Infinity;
  const tb = b.date ? Date.parse(b.date) : Infinity;
  return ta - tb;
}

function parseRounds(value: string | null): Round[] {
  if (!value) return [];
  try {
    const a = JSON.parse(value);
    if (!Array.isArray(a)) return [];
    return a
      .filter((r) => r && typeof r.id === "string")
      .map((r) => ({
        id: r.id,
        title: typeof r.title === "string" ? r.title : "Deploy",
        date: typeof r.date === "string" ? r.date : "",
        features: typeof r.features === "string" ? r.features : "",
        createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
        pre: parseChecklist(r.pre),
        post: parseChecklist(r.post),
      }));
  } catch {}
  return [];
}

export function ProjectDeploys({
  projectId,
  value,
  canEdit,
  members = [],
  currentUserId,
  canOverride = false,
}: {
  projectId: string;
  value: string | null;
  canEdit: boolean;
  members?: ChecklistMember[];
  currentUserId?: string;
  canOverride?: boolean;
}) {
  const [rounds, setRounds] = useState<Round[]>(() => parseRounds(value));
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [features, setFeatures] = useState("");
  const [adding, setAdding] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const persist = (next: Round[]) => {
    setRounds(next);
    start(async () => {
      try {
        await updateProjectDoc(projectId, "deploys", JSON.stringify(next));
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const addRound = () => {
    const t = title.trim() || `Deploy ${formatThaiDateShort(new Date())}`;
    const round: Round = { id: crypto.randomUUID(), title: t, date: date || new Date().toISOString(), features: features.trim(), createdAt: new Date().toISOString(), pre: seedItems(PRE_DEFAULTS), post: seedItems(POST_DEFAULTS) };
    persist([round, ...rounds]);
    setTitle(""); setDate(""); setFeatures("");
    setAdding(false);
  };
  const removeRound = (id: string) => { if (confirm("ลบรอบ deploy นี้?")) persist(rounds.filter((r) => r.id !== id)); };
  const updateRound = (id: string, fn: (r: Round) => Round) => persist(rounds.map((r) => (r.id === id ? fn(r) : r)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">เช็คลิสต์ทุกครั้งที่ deploy / อัปเดตฟีเจอร์ — มีทั้งก่อนขึ้น (Pre) และหลังขึ้น (Post)</p>
        {canEdit && !adding && (
          <Button type="button" size="sm" className="gap-1.5" onClick={() => setAdding(true)}><Plus className="size-4" /> เพิ่มรอบ Deploy</Button>
        )}
      </div>

      {canEdit && adding && (
        <form onSubmit={(e) => { e.preventDefault(); addRound(); }} className="space-y-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] font-medium text-muted-foreground">ชื่อ / เวอร์ชัน</div>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น v1.4 — feature ใหม่ X" autoFocus />
            </div>
            <div>
              <div className="mb-1 text-[11px] font-medium text-muted-foreground">วันเวลา deploy</div>
              <DateTimePicker value={date ? new Date(date) : null} onChange={(d) => setDate(d ? d.toISOString() : "")} placeholder="เลือกวันเวลา deploy" />
            </div>
          </div>
          <div>
            <div className="mb-1 text-[11px] font-medium text-muted-foreground">ฟีเจอร์ / สิ่งที่อัปเดตในรอบนี้</div>
            <Textarea value={features} onChange={(e) => setFeatures(e.target.value)} rows={3} placeholder="พิมพ์ทีละบรรทัด เช่น&#10;- เพิ่มแท็บ Deploy&#10;- แก้บั๊กแจ้งเตือน" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => { setAdding(false); setTitle(""); setDate(""); setFeatures(""); }} disabled={pending}>ยกเลิก</Button>
            <Button type="submit" size="sm" disabled={pending}>เพิ่มรอบ</Button>
          </div>
        </form>
      )}

      {rounds.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-10 text-center text-sm text-muted-foreground">ยังไม่มีรอบ deploy — กด “เพิ่มรอบ Deploy” เพื่อเริ่มเช็คลิสต์</p>
      ) : (() => {
        const active = rounds.filter((r) => !roundDone(r)).sort(byDeployDate);
        const done = rounds.filter(roundDone).sort(byDeployDate);
        const renderRound = (r: Round, defaultOpen: boolean) => (
          <RoundCard
            key={r.id}
            round={r}
            defaultOpen={defaultOpen}
            canEdit={canEdit}
            members={members}
            currentUserId={currentUserId}
            canOverride={canOverride}
            pending={pending}
            onDelete={() => removeRound(r.id)}
            onPatch={(patch) => updateRound(r.id, (x) => ({ ...x, ...patch }))}
            onPre={(items) => updateRound(r.id, (x) => ({ ...x, pre: items }))}
            onPost={(items) => updateRound(r.id, (x) => ({ ...x, post: items }))}
          />
        );
        return (
          <div className="space-y-3">
            {/* Upcoming/in-progress rounds — nearest deploy date on top */}
            {active.map((r, idx) => renderRound(r, idx === 0))}
            {active.length === 0 && (
              <p className="rounded-xl border border-dashed border-emerald-500/20 bg-emerald-500/[0.04] py-8 text-center text-sm text-emerald-700 dark:text-emerald-200">ขึ้นระบบครบทุกรอบแล้ว 🎉</p>
            )}

            {/* Deployed/finished rounds — collapsed out of the main view */}
            {done.length > 0 && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowDone((v) => !v)}
                  className="flex w-full items-center gap-2 rounded-lg px-1 py-2 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                >
                  {showDone ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
                  <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" /> ขึ้นระบบแล้ว ({done.length})</span>
                  <span className="h-px flex-1 bg-tint/10" />
                </button>
                {showDone && <div className="mt-2 space-y-3">{done.map((r) => renderRound(r, false))}</div>}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}

function RoundCard({
  round,
  defaultOpen,
  canEdit,
  members,
  currentUserId,
  canOverride,
  pending,
  onDelete,
  onPatch,
  onPre,
  onPost,
}: {
  round: Round;
  defaultOpen: boolean;
  canEdit: boolean;
  members: ChecklistMember[];
  currentUserId?: string;
  canOverride?: boolean;
  pending: boolean;
  onDelete: () => void;
  onPatch: (patch: Partial<Round>) => void;
  onPre: (items: ChecklistItem[]) => void;
  onPost: (items: ChecklistItem[]) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [features, setFeatures] = useState(round.features);
  const pre = checklistProgress(round.pre);
  const post = checklistProgress(round.post);
  const totalItems = pre.total + post.total;
  const overallPct = totalItems ? Math.round(((pre.done + post.done) / totalItems) * 100) : 0;
  const allDone = totalItems > 0 && pre.done === pre.total && post.done === post.total;
  const dateLabel = round.date ? `${formatThaiDateShort(new Date(round.date))} ${formatTime(round.date)} น.` : `${formatThaiDateShort(round.createdAt)} (สร้าง)`;
  const featureLines = round.features.split("\n").map((s) => s.replace(/^[-•]\s*/, "").trim()).filter(Boolean);

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-tint/[0.02] transition-colors", allDone ? "border-emerald-500/30" : "border-tint/10")}>
      {/* Header */}
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 p-3.5 text-left transition hover:bg-tint/[0.02]">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", allDone ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-sky-500/15 text-sky-600 dark:text-sky-300")}>
          <Rocket className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{round.title}</span>
            {allDone && <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-600 dark:text-emerald-300">เสร็จครบ</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground"><CalendarClock className="size-3" /> {dateLabel}</span>
        </span>
        <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-700 dark:text-amber-200"><ArrowUpCircle className="size-3" /> {pre.done}/{pre.total}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-200"><CheckCircle2 className="size-3" /> {post.done}/{post.total}</span>
        </div>
        <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-muted-foreground">{overallPct}%</span>
        {canEdit && (
          <span role="button" tabIndex={-1} onClick={(e) => { e.stopPropagation(); onDelete(); }} className="shrink-0 rounded p-1 text-muted-foreground transition hover:text-red-600 dark:text-red-400" aria-label="ลบรอบ"><Trash2 className="size-4" /></span>
        )}
        {open ? <ChevronDown className="size-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
      </button>

      {/* Slim overall progress bar (always visible) */}
      <div className="h-1 w-full bg-tint/5">
        <div className={cn("h-full transition-all", allDone ? "bg-emerald-400" : "bg-sky-400")} style={{ width: `${overallPct}%` }} />
      </div>

      {open && (
        <div className="space-y-3.5 border-t border-tint/10 p-3.5">
          {/* Date + features panel */}
          <div className="grid gap-3 rounded-lg border border-tint/10 bg-black/20 p-3 sm:grid-cols-2 lg:grid-cols-[320px_1fr]">
            <div className="min-w-0">
              <div className="mb-1 text-[11px] font-medium text-muted-foreground">วันเวลา deploy</div>
              {canEdit ? (
                <DateTimePicker value={round.date ? new Date(round.date) : null} onChange={(d) => onPatch({ date: d ? d.toISOString() : "" })} placeholder="เลือกวันเวลา deploy" />
              ) : (
                <p className="text-sm text-foreground">{dateLabel}</p>
              )}
            </div>
            <div className="min-w-0">
              <div className="mb-1 text-[11px] font-medium text-muted-foreground">ฟีเจอร์ / สิ่งที่อัปเดตในรอบนี้</div>
              {canEdit ? (
                <Textarea
                  value={features}
                  onChange={(e) => setFeatures(e.target.value)}
                  onBlur={() => { if (features !== round.features) onPatch({ features }); }}
                  rows={3}
                  placeholder="พิมพ์รายการฟีเจอร์ทีละบรรทัด"
                  disabled={pending}
                />
              ) : featureLines.length > 0 ? (
                <ul className="list-disc space-y-0.5 pl-4 text-sm text-muted-foreground">
                  {featureLines.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">—</p>
              )}
            </div>
          </div>

          {/* Pre / Post checklists */}
          <div className="grid gap-3 lg:grid-cols-2">
            <ChecklistColumn
              title="ก่อนขึ้น (Pre-deploy)"
              icon={<ArrowUpCircle className="size-3.5" />}
              tone="amber"
              progress={pre}
              items={round.pre}
              onChange={onPre}
              canEdit={canEdit}
              members={members}
              currentUserId={currentUserId}
              canOverride={canOverride}
              pending={pending}
              addPlaceholder="เพิ่มรายการก่อนขึ้น…"
            />
            <ChecklistColumn
              title="หลังขึ้น (Post-deploy)"
              icon={<CheckCircle2 className="size-3.5" />}
              tone="emerald"
              progress={post}
              items={round.post}
              onChange={onPost}
              canEdit={canEdit}
              members={members}
              currentUserId={currentUserId}
              canOverride={canOverride}
              pending={pending}
              addPlaceholder="เพิ่มรายการหลังขึ้น…"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function ChecklistColumn({
  title,
  icon,
  tone,
  progress,
  items,
  onChange,
  canEdit,
  members,
  currentUserId,
  canOverride,
  pending,
  addPlaceholder,
}: {
  title: string;
  icon: React.ReactNode;
  tone: "amber" | "emerald";
  progress: { done: number; total: number; pct: number };
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  canEdit: boolean;
  members: ChecklistMember[];
  currentUserId?: string;
  canOverride?: boolean;
  pending: boolean;
  addPlaceholder: string;
}) {
  const head = tone === "amber" ? "bg-amber-500/10 text-amber-700 dark:text-amber-200" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-200";
  return (
    <div className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold", head)}>{icon} {title}</h4>
        <span className="text-[11px] tabular-nums text-muted-foreground">{progress.done}/{progress.total} · {progress.pct}%</span>
      </div>
      <Progress value={progress.pct} className="mb-2.5 h-1.5" />
      <ChecklistEditor items={items} onChange={onChange} canEdit={canEdit} members={members} currentUserId={currentUserId} canOverride={canOverride} disabled={pending} addPlaceholder={addPlaceholder} />
    </div>
  );
}
