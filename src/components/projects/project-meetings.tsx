"use client";

import { useState, useTransition, useRef } from "react";
import { useRouter } from "next/navigation";
import { AnchoredDropdown } from "@/components/common/anchored-dropdown";
import {
  format,
  startOfMonth,
  startOfWeek,
  addWeeks,
  addMonths,
  eachDayOfInterval,
  isSameDay,
  isSameMonth,
} from "date-fns";
import { Plus, Trash2, CalendarPlus, Clock, Video, List, CalendarDays, ChevronLeft, ChevronRight, UserPlus, X, Users, Pencil, ChevronDown, CheckCircle2, CalendarClock, Lightbulb, ListTodo, GraduationCap } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { createProjectMeeting, updateProjectMeeting, deleteProjectMeeting, setMeetingAttendees, updateMeetingStatus, updateMeetingSummary, createMeetingTask } from "@/lib/actions/projects";
import { formatThaiDateShort, formatTime, cn } from "@/lib/utils";
import { taskHref } from "@/lib/tasks/href";
import { toast } from "sonner";

export type Attendee = { id: string; name: string | null; image: string | null; email: string | null };
export type Member = { id: string; name: string | null; image: string | null; email: string | null };
export type MeetingTask = { id: string; code: string | null; number: number; title: string; status: string; assignee?: { id: string; name: string | null; image: string | null } | null };
export type Meeting = {
  id: string;
  status?: string;
  title: string;
  startAt: string;
  endAt: string | null;
  link: string | null;
  note: string | null;
  details: string | null;
  summary?: string | null;
  proposedBy?: { id: string; name: string | null } | null;
  attendees: Attendee[];
  tasks?: MeetingTask[];
};

const STATUS_META: Record<string, { label: string; cls: string }> = {
  proposed: { label: "ข้อเสนอ", cls: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200" },
  scheduled: { label: "นัดแล้ว", cls: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200" },
  done: { label: "เสร็จสิ้น", cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200" },
  cancelled: { label: "ยกเลิก", cls: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground" },
};

function gcalUrl(m: Meeting): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  const s = new Date(m.startAt);
  const e = m.endAt ? new Date(m.endAt) : new Date(s.getTime() + 3600000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: m.title,
    dates: `${fmt(s)}/${fmt(e)}`,
    details: [m.details, m.note, m.link].filter(Boolean).join("\n"),
    location: m.link ?? "",
  });
  // Invite assigned people as Google Calendar guests.
  for (const a of m.attendees) if (a.email) params.append("add", a.email);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const KIND_LABELS = {
  meeting: { item: "นัดประชุม", add: "เพิ่มนัดประชุม", addShort: "เพิ่มนัด", titlePlaceholder: "หัวข้อประชุม", join: "เข้าห้องประชุม", linkPlaceholder: "ลิงก์ประชุม (Google Meet / Zoom / Calendar)", saved: "เพิ่มนัดประชุมแล้ว", confirmDel: "ลบนัดประชุมนี้?", empty: "ยังไม่มีนัดประชุม" },
  training: { item: "อบรม", add: "เพิ่ม Training", addShort: "เพิ่ม", titlePlaceholder: "หัวข้ออบรม / Training", join: "เข้าห้องอบรม", linkPlaceholder: "ลิงก์อบรม (Google Meet / Zoom / เอกสาร)", saved: "เพิ่ม Training แล้ว", confirmDel: "ลบ Training นี้?", empty: "ยังไม่มี Training" },
} as const;

export function ProjectMeetings({ projectId, slug, meetings, canEdit, kind = "meeting", members = [] }: { projectId: string; slug: string; meetings: Meeting[]; canEdit: boolean; kind?: "meeting" | "training"; members?: Member[] }) {
  const L = KIND_LABELS[kind];
  const [mode, setMode] = useState<"list" | "calendar">("list");
  const [adding, setAdding] = useState(false);
  const [proposeMode, setProposeMode] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [details, setDetails] = useState("");
  const [attendeeIds, setAttendeeIds] = useState<string[]>([]);
  const [month, setMonth] = useState<Date>(() => startOfMonth(new Date()));
  const [detail, setDetail] = useState<Meeting | null>(null);
  const [pending, startT] = useTransition();
  const router = useRouter();

  // From the calendar peek modal → jump to the full item in the list and highlight it.
  const goToDetail = (m: Meeting) => {
    setDetail(null);
    setMode("list");
    setTimeout(() => {
      const el = document.getElementById(`meeting-${m.id}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.classList.add("ring-2", "ring-sky-400/60");
      setTimeout(() => el?.classList.remove("ring-2", "ring-sky-400/60"), 1800);
    }, 80);
  };

  const reset = () => { setTitle(""); setStart(null); setEnd(null); setLink(""); setNote(""); setDetails(""); setAttendeeIds([]); setEditingId(null); setProposeMode(false); };

  const openEdit = (m: Meeting) => {
    setEditingId(m.id);
    setTitle(m.title);
    setStart(new Date(m.startAt));
    setEnd(m.endAt ? new Date(m.endAt) : null);
    setLink(m.link ?? "");
    setNote(m.note ?? "");
    setDetails(m.details ?? "");
    setAttendeeIds(m.attendees.map((a) => a.id));
    setAdding(true);
  };

  const submit = () => {
    if (!title.trim()) { toast.error("กรอกหัวข้อ"); return; }
    if (!proposeMode && !start) { toast.error("เลือกวันเวลานัด"); return; }
    startT(async () => {
      try {
        const startIso = (start ?? new Date()).toISOString();
        const payload = { projectId, kind, status: (proposeMode ? "proposed" : "scheduled") as "proposed" | "scheduled", title, startAt: startIso, endAt: end ? end.toISOString() : null, link: link || null, note: note || null, details: details || null, attendeeIds };
        if (editingId) {
          await updateProjectMeeting(editingId, payload);
          toast.success("บันทึกแล้ว");
        } else {
          await createProjectMeeting(payload);
          toast.success(L.saved);
        }
        setAdding(false);
        reset();
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const del = (id: string) => {
    if (!confirm(L.confirmDel)) return;
    startT(async () => {
      try { await deleteProjectMeeting(id); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  // eslint-disable-next-line react-hooks/purity -- บัคเก็ตประชุมใกล้/ผ่านมา ใช้เวลาปัจจุบันตอน render พอ
  const now = Date.now();
  const sorted = [...meetings].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
  const proposed = sorted.filter((m) => m.status === "proposed");
  const active = sorted.filter((m) => m.status !== "proposed" && m.status !== "cancelled");
  const upcoming = active.filter((m) => new Date(m.startAt).getTime() >= now - 3600000);
  const past = active.filter((m) => new Date(m.startAt).getTime() < now - 3600000).reverse();

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg border border-tint/10 bg-tint/5 p-0.5">
          <button type="button" onClick={() => setMode("list")} className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition", mode === "list" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <List className="size-3.5" /> รายการ
          </button>
          <button type="button" onClick={() => setMode("calendar")} className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition", mode === "calendar" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-foreground")}>
            <CalendarDays className="size-3.5" /> ปฏิทิน
          </button>
        </div>
        {canEdit && (
          <div className="flex items-center gap-1.5">
            {kind === "meeting" && (
              <Button type="button" size="sm" variant="outline" className="gap-1.5 border-violet-400/30 bg-violet-500/10 text-violet-700 dark:text-violet-200 hover:bg-violet-500/20" onClick={() => { setProposeMode(true); setAdding(true); }}>
                <Lightbulb className="size-4" /> เสนอประชุม
              </Button>
            )}
            <Button type="button" size="sm" className="gap-1.5" onClick={() => { setProposeMode(false); setAdding(true); }}>
              <Plus className="size-4" /> {L.add}
            </Button>
          </div>
        )}
      </div>

      <Dialog open={adding} onOpenChange={(o) => { if (!o) { setAdding(false); reset(); } }}>
        <DialogContent aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto overflow-x-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? `แก้ไข${L.item}` : proposeMode ? "เสนอขอประชุม" : L.add}</DialogTitle>
            {proposeMode && <p className="text-xs text-muted-foreground">เสนอหัวข้อ/วาระที่อยากประชุม — เจ้าของโปรเจกต์ยืนยันวันเวลาทีหลังได้</p>}
          </DialogHeader>
          <div className="space-y-2">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L.titlePlaceholder} autoFocus />
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">เริ่ม</div>
                <DateTimePicker value={start} onChange={(d) => setStart(d ?? null)} placeholder="เลือกวัน/เวลา" />
              </div>
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">สิ้นสุด (ไม่บังคับ)</div>
                <DateTimePicker value={end} onChange={(d) => setEnd(d ?? null)} placeholder="เลือกวัน/เวลา" />
              </div>
            </div>
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder={L.linkPlaceholder} />
            <Textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="รายละเอียด / วาระ (ไม่บังคับ)" rows={4} />
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="หมายเหตุสั้น ๆ (ไม่บังคับ)" />
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground"><Users className="size-3.5" /> ผู้เกี่ยวข้อง (จะเชิญเข้า Google Calendar)</div>
              <div className="flex flex-wrap gap-1.5">
                {members.length === 0 && <span className="text-[11px] text-muted-foreground">ยังไม่มีสมาชิกในโปรเจกต์</span>}
                {members.map((m) => {
                  const on = attendeeIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAttendeeIds((ids) => (on ? ids.filter((x) => x !== m.id) : [...ids, m.id]))}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2 text-[11px] transition",
                        on ? "border-sky-400/40 bg-sky-500/15 text-sky-700 dark:text-sky-100" : "border-tint/10 bg-tint/[0.04] text-muted-foreground hover:bg-tint/10",
                      )}
                    >
                      <Avatar className="size-4">
                        {m.image && <AvatarImage src={m.image} />}
                        <AvatarFallback className="bg-muted text-[8px]">{m.name?.[0] ?? "?"}</AvatarFallback>
                      </Avatar>
                      <span className="max-w-[120px] truncate">{m.name ?? "—"}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" size="sm" variant="outline" onClick={() => { setAdding(false); reset(); }} disabled={pending}>ยกเลิก</Button>
            <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "กำลังบันทึก..." : L.addShort}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {meetings.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-10 text-center text-sm text-muted-foreground">{L.empty}</p>
      ) : mode === "calendar" ? (
        <MeetingCalendar meetings={sorted} month={month} onPrev={() => setMonth((m) => addMonths(m, -1))} onNext={() => setMonth((m) => addMonths(m, 1))} onToday={() => setMonth(startOfMonth(new Date()))} onSelect={setDetail} />
      ) : (
        <div className="space-y-4">
          {proposed.length > 0 && (
            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300"><Lightbulb className="size-3.5" /> ข้อเสนอประชุม ({proposed.length})</h4>
              {proposed.map((m) => <MeetingRow key={m.id} m={m} slug={slug} canEdit={canEdit} onDelete={del} onEdit={openEdit} members={members} />)}
            </div>
          )}
          {upcoming.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">กำลังจะถึง ({upcoming.length})</h4>
              {upcoming.map((m) => <MeetingRow key={m.id} m={m} slug={slug} canEdit={canEdit} onDelete={del} onEdit={openEdit} members={members} />)}
            </div>
          )}
          {past.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">ผ่านมาแล้ว ({past.length})</h4>
              {past.map((m) => <MeetingRow key={m.id} m={m} slug={slug} canEdit={canEdit} onDelete={del} onEdit={openEdit} members={members} past />)}
            </div>
          )}
        </div>
      )}

      {/* Calendar peek → detail modal, with a jump-to-full-detail action */}
      <Dialog open={detail !== null} onOpenChange={(o) => { if (!o) setDetail(null); }}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-md">
          {detail && (() => {
            const dm = STATUS_META[detail.status ?? "scheduled"] ?? STATUS_META.scheduled;
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-base">
                    {kind === "training" ? <GraduationCap className="size-4 text-violet-600 dark:text-violet-300" /> : <CalendarClock className="size-4 text-sky-600 dark:text-sky-300" />}
                    {detail.title}
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", dm.cls)}>{dm.label}</span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground"><Clock className="size-3.5" /> {formatThaiDateShort(detail.startAt)} {formatTime(detail.startAt)}{detail.endAt && ` – ${formatTime(detail.endAt)}`}</span>
                  </div>
                  {detail.details && <p className="whitespace-pre-wrap text-foreground/90">{detail.details}</p>}
                  {detail.attendees.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-muted-foreground">ผู้เข้าร่วม:</span>
                      {detail.attendees.map((a) => (
                        <span key={a.id} className="inline-flex items-center gap-1 rounded-full border border-tint/10 bg-tint/5 py-0.5 pl-0.5 pr-2 text-xs">
                          <Avatar className="size-4"><AvatarImage src={a.image ?? undefined} /><AvatarFallback className="bg-muted text-[8px]">{a.name?.[0] ?? "?"}</AvatarFallback></Avatar>
                          <span className="truncate">{a.name ?? "—"}</span>
                        </span>
                      ))}
                    </div>
                  )}
                  {detail.link && (
                    <a href={detail.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-3 py-1.5 text-xs text-sky-600 dark:text-sky-300 transition hover:bg-tint/10"><Video className="size-3.5" /> เข้าห้องประชุม</a>
                  )}
                </div>
                <DialogFooter>
                  <Button type="button" size="sm" onClick={() => goToDetail(detail)} className="gap-1.5">ดูรายละเอียดเต็ม →</Button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MeetingRow({ m, slug, canEdit, onDelete, onEdit, members, past }: { m: Meeting; slug: string; canEdit: boolean; onDelete: (id: string) => void; onEdit: (m: Meeting) => void; members: Member[]; past?: boolean }) {
  const s = new Date(m.startAt);
  const [pending, startT] = useTransition();
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState(m.summary ?? "");
  const [newTask, setNewTask] = useState("");
  const router = useRouter();
  const status = m.status ?? "scheduled";
  const sm = STATUS_META[status] ?? STATUS_META.scheduled;
  const tasks = m.tasks ?? [];

  const setStatus = (next: string) => startT(async () => {
    try { await updateMeetingStatus(m.id, next); toast.success("อัปเดตสถานะแล้ว"); router.refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
  });
  const saveSummary = () => startT(async () => {
    try { await updateMeetingSummary(m.id, summary); toast.success("บันทึกสรุปแล้ว"); router.refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
  });
  const addTask = () => {
    if (!newTask.trim()) return;
    startT(async () => {
      try { await createMeetingTask(m.id, newTask.trim()); setNewTask(""); toast.success("สร้างงานแล้ว"); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  const saveAttendees = (ids: string[]) => {
    startT(async () => {
      try { await setMeetingAttendees(m.id, ids); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };
  const toggle = (id: string) => {
    const has = m.attendees.some((a) => a.id === id);
    saveAttendees(has ? m.attendees.filter((a) => a.id !== id).map((a) => a.id) : [...m.attendees.map((a) => a.id), id]);
    setPicking(false);
  };

  return (
    <div id={`meeting-${m.id}`} className={cn("flex scroll-mt-24 items-stretch gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3 transition-shadow", past && "opacity-70")}>
      <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-tint/5 py-1">
        <span className="text-[10px] uppercase text-muted-foreground">{format(s, "MMM")}</span>
        <span className="text-lg font-bold leading-none text-foreground">{format(s, "d")}</span>
        <span className="mt-0.5 text-[10px] text-muted-foreground">{formatTime(m.startAt)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">{m.title}</span>
          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium", sm.cls)}>{sm.label}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {status === "proposed" ? (
            <span className="flex items-center gap-1 text-violet-600 dark:text-violet-300/80"><CalendarClock className="size-3.5" /> รอยืนยันวันเวลา</span>
          ) : (
            <span className="flex items-center gap-1"><Clock className="size-3.5" /> {formatThaiDateShort(m.startAt)} {formatTime(m.startAt)}{m.endAt && ` – ${formatTime(m.endAt)}`}</span>
          )}
          {m.link && <a href={m.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300 hover:underline"><Video className="size-3.5" /> เข้าห้องประชุม</a>}
          {m.proposedBy?.name && status === "proposed" && <span className="text-muted-foreground">เสนอโดย {m.proposedBy.name}</span>}
        </div>
        {canEdit && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {status === "proposed" && <button type="button" disabled={pending} onClick={() => setStatus("scheduled")} className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-700 dark:text-sky-200 hover:bg-sky-500/20"><CalendarClock className="size-3" /> ยืนยันนัด</button>}
            {status === "scheduled" && <button type="button" disabled={pending} onClick={() => setStatus("done")} className="inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/20"><CheckCircle2 className="size-3" /> เสร็จสิ้น</button>}
            {status !== "cancelled" && status !== "done" && <button type="button" disabled={pending} onClick={() => setStatus("cancelled")} className="rounded-md border border-tint/10 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-tint/5">ยกเลิก</button>}
            {status === "done" && <button type="button" disabled={pending} onClick={() => setStatus("scheduled")} className="rounded-md border border-tint/10 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-tint/5">เปิดใหม่</button>}
            <button type="button" onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 rounded-md border border-tint/10 px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-tint/5">
              <ListTodo className="size-3" /> สรุป & งาน{tasks.length > 0 ? ` (${tasks.length})` : ""} <ChevronDown className={cn("size-3 transition", open && "rotate-180")} />
            </button>
          </div>
        )}
        {m.details && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{m.details}</p>}
        {m.note && <p className="mt-1 text-xs text-muted-foreground">{m.note}</p>}

        {/* Attendees (ผู้เกี่ยวข้อง) */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {m.attendees.map((a) => (
            <span key={a.id} className="inline-flex items-center gap-1 rounded-full border border-tint/10 bg-tint/[0.04] py-0.5 pl-0.5 pr-1.5 text-[11px] text-muted-foreground">
              <Avatar className="size-4">
                {a.image && <AvatarImage src={a.image} />}
                <AvatarFallback className="bg-muted text-[8px]">{a.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
              <span className="max-w-[110px] truncate">{a.name ?? "—"}</span>
              {canEdit && (
                <button type="button" disabled={pending} onClick={() => toggle(a.id)} className="text-muted-foreground hover:text-red-600 dark:text-red-400" aria-label="ลบผู้เกี่ยวข้อง"><X className="size-3" /></button>
              )}
            </span>
          ))}
          {m.attendees.length === 0 && !canEdit && <span className="text-[11px] text-muted-foreground">ไม่มีผู้เกี่ยวข้อง</span>}
          {canEdit && (
            <AttendeePicker
              open={picking}
              onToggleOpen={() => setPicking((v) => !v)}
              members={members.filter((mm) => !m.attendees.some((a) => a.id === mm.id))}
              onPick={(id) => toggle(id)}
            />
          )}
        </div>

        {/* สรุป & งานที่เกี่ยวเนื่อง (action items) */}
        {(open || (!canEdit && (m.summary || tasks.length > 0))) && (
          <div className="mt-3 space-y-3 rounded-lg border border-tint/10 bg-black/20 p-3">
            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">สรุปการประชุม</div>
              {canEdit ? (
                <div className="space-y-1.5">
                  <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} placeholder="บันทึกสรุป / มติที่ประชุม…" />
                  {summary !== (m.summary ?? "") && <div className="flex justify-end"><Button type="button" size="sm" onClick={saveSummary} disabled={pending}>บันทึกสรุป</Button></div>}
                </div>
              ) : m.summary ? (
                <p className="whitespace-pre-wrap text-xs text-muted-foreground">{m.summary}</p>
              ) : (
                <p className="text-xs text-muted-foreground">— ยังไม่มีสรุป —</p>
              )}
            </div>
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"><ListTodo className="size-3.5" /> งานที่เกี่ยวเนื่อง ({tasks.length})</div>
              <div className="space-y-1">
                {tasks.map((t) => (
                  <Link key={t.id} href={taskHref(t.id, slug)} className="flex items-center gap-2 rounded-md border border-tint/10 bg-tint/[0.02] px-2 py-1.5 text-xs transition hover:bg-tint/5">
                    <span className={cn("size-1.5 shrink-0 rounded-full", t.status === "DONE" ? "bg-emerald-400" : t.status === "IN_PROGRESS" ? "bg-amber-400" : "bg-zinc-500")} />
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{t.code ?? `#${t.number}`}</span>
                    <span className={cn("min-w-0 flex-1 truncate text-foreground", t.status === "DONE" && "text-muted-foreground line-through")}>{t.title}</span>
                    {t.assignee && (
                      <Avatar className="size-4 shrink-0" title={t.assignee.name ?? undefined}>
                        {t.assignee.image && <AvatarImage src={t.assignee.image} />}
                        <AvatarFallback className="bg-muted text-[7px]">{t.assignee.name?.[0] ?? "?"}</AvatarFallback>
                      </Avatar>
                    )}
                  </Link>
                ))}
                {tasks.length === 0 && !canEdit && <p className="text-xs text-muted-foreground">— ไม่มี —</p>}
              </div>
              {canEdit && (
                <form onSubmit={(e) => { e.preventDefault(); addTask(); }} className="mt-1.5 flex items-center gap-1.5">
                  <Input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="แตกเป็นงาน… (เช่น ทำสไลด์สรุป)" className="h-8 text-xs" />
                  <Button type="submit" size="sm" className="h-8 shrink-0 gap-1" disabled={pending || !newTask.trim()}><Plus className="size-3.5" /> สร้างงาน</Button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-1.5">
        <a href={gcalUrl(m)} target="_blank" rel="noopener noreferrer" title="เพิ่มลง Google Calendar (พร้อมเชิญผู้เกี่ยวข้อง)" className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground transition hover:bg-tint/10">
          <CalendarPlus className="size-3.5" /> Calendar
        </a>
        {canEdit && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => onEdit(m)} className="rounded p-1 text-muted-foreground transition hover:text-foreground" aria-label="แก้ไข"><Pencil className="size-3.5" /></button>
            <button type="button" onClick={() => onDelete(m.id)} className="rounded p-1 text-muted-foreground transition hover:text-red-600 dark:text-red-400" aria-label="ลบ"><Trash2 className="size-3.5" /></button>
          </div>
        )}
      </div>
    </div>
  );
}

function AttendeePicker({ open, onToggleOpen, members, onPick }: { open: boolean; onToggleOpen: () => void; members: Member[]; onPick: (id: string) => void }) {
  const btnRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="relative">
      <button ref={btnRef} type="button" onClick={onToggleOpen} className="inline-flex items-center gap-1 rounded-full border border-dashed border-tint/15 px-2 py-0.5 text-[11px] text-muted-foreground transition hover:border-tint/30 hover:text-foreground">
        <UserPlus className="size-3" /> ผู้เกี่ยวข้อง
      </button>
      <AnchoredDropdown anchorRef={btnRef} open={open} onClose={onToggleOpen} className="p-1">
        {members.length === 0 ? (
          <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">ไม่มีสมาชิกให้เลือกเพิ่ม</p>
        ) : (
          members.map((m) => (
            <button key={m.id} type="button" onClick={() => onPick(m.id)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-foreground transition hover:bg-tint/10">
              <Avatar className="size-5">
                {m.image && <AvatarImage src={m.image} />}
                <AvatarFallback className="bg-muted text-[9px]">{m.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
              <span className="truncate">{m.name ?? "—"}</span>
            </button>
          ))
        )}
      </AnchoredDropdown>
    </div>
  );
}

function MeetingCalendar({ meetings, month, onPrev, onNext, onToday, onSelect }: { meetings: Meeting[]; month: Date; onPrev: () => void; onNext: () => void; onToday: () => void; onSelect: (m: Meeting) => void }) {
  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: gridStart, end: addWeeks(gridStart, 6) }).slice(0, 42);
  const today = new Date();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">{format(month, "MMMM yyyy")}</h3>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onToday} className="rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-xs text-muted-foreground hover:bg-tint/10">วันนี้</button>
          <button type="button" onClick={onPrev} className="rounded-md border border-tint/10 bg-tint/5 p-1 text-muted-foreground hover:bg-tint/10"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={onNext} className="rounded-md border border-tint/10 bg-tint/5 p-1 text-muted-foreground hover:bg-tint/10"><ChevronRight className="size-4" /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-tint/10 bg-tint/10">
        {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((d) => (
          <div key={d} className="bg-card/60 py-1.5 text-center text-[11px] font-medium text-muted-foreground">{d}</div>
        ))}
        {days.map((day) => {
          const dayMeetings = meetings.filter((m) => isSameDay(new Date(m.startAt), day));
          const inMonth = isSameMonth(day, month);
          const isToday = isSameDay(day, today);
          return (
            <div key={day.toISOString()} className={cn("min-h-[92px] bg-card/40 p-1", !inMonth && "opacity-40")}>
              <div className={cn("mb-1 text-right text-[10px]", isToday ? "font-bold text-sky-600 dark:text-sky-300" : "text-muted-foreground")}>{format(day, "d")}</div>
              <div className="space-y-0.5">
                {dayMeetings.slice(0, 3).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelect(m)}
                    title={m.title}
                    className="block w-full truncate rounded bg-sky-500/15 px-1 py-0.5 text-left text-[10px] text-sky-700 dark:text-sky-200 transition hover:bg-sky-500/25"
                  >
                    {formatTime(m.startAt)} {m.title}
                  </button>
                ))}
                {dayMeetings.length > 3 && <div className="px-1 text-[9px] text-muted-foreground">+{dayMeetings.length - 3}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
