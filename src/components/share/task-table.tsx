"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { MessageSquarePlus, Link2, Check, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { shareAddComment, shareSetTaskReview } from "@/lib/actions/project-share";
import { STATUS, PRIORITY } from "@/components/share/share-bits";
import type { ShareTask } from "@/components/share/share-types";

// Spreadsheet-style table — customers review (ผ่าน/ไม่ผ่าน), see ALL assignees, open
// the UAT link, and add notes per row. Read-only when the link isn't EDIT.
export function TaskTable({ items, token, canEdit, guestName, onChanged }: { items: ShareTask[]; token: string; canEdit: boolean; guestName: string; onChanged: () => void }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-tint/15">
      <table className="w-full min-w-[820px] border-collapse text-sm">
        <thead>
          <tr className="bg-tint/[0.06] text-left text-xs text-muted-foreground">
            <th className="border-b border-tint/15 px-3 py-2 font-semibold">งาน</th>
            <th className="border-b border-l border-tint/15 px-3 py-2 font-semibold">สถานะ</th>
            <th className="border-b border-l border-tint/15 px-3 py-2 font-semibold">ความสำคัญ</th>
            <th className="border-b border-l border-tint/15 px-3 py-2 font-semibold">ผู้รับผิดชอบ</th>
            <th className="border-b border-l border-tint/15 px-3 py-2 font-semibold">กำหนดส่ง</th>
            <th className="border-b border-l border-tint/15 px-3 py-2 font-semibold">UAT</th>
            <th className="border-b border-l border-tint/15 px-3 py-2 font-semibold">ตรวจรับ</th>
          </tr>
        </thead>
        <tbody>
          {items.map((t, i) => (
            <TaskTableRow key={t.id} task={t} zebra={i % 2 === 1} token={token} canEdit={canEdit} guestName={guestName} onChanged={onChanged} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TaskTableRow({ task, zebra, token, canEdit, guestName, onChanged }: { task: ShareTask; zebra: boolean; token: string; canEdit: boolean; guestName: string; onChanged: () => void }) {
  const [pending, startT] = useTransition();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const st = STATUS[task.status] ?? STATUS.TODO;
  const pr = PRIORITY[task.priority];
  const people = task.assigneePeople?.length
    ? task.assigneePeople
    : task.assigneeName ? [{ name: task.assigneeName, image: task.assigneeImage, primary: true }] : [];
  const v = task.customerReview ?? null;
  // "Ready to review" = the team has delivered it (done / has a UAT link) or a verdict already exists.
  const reviewable = task.status === "DONE" || !!task.uatUrl || v !== null;
  const zcls = zebra ? "bg-tint/[0.02]" : "";
  const idle = "px-1.5 py-1 text-muted-foreground transition hover:bg-tint/5";

  const needName = () => { if (!guestName.trim()) { toast.error("เลือกชื่อผู้ตรวจด้านบนก่อน"); return false; } return true; };
  const setVerdict = (verdict: string) => {
    if (!needName()) return;
    startT(async () => {
      try { await shareSetTaskReview(token, task.id, verdict, guestName.trim()); toast.success(verdict === "APPROVED" ? "ตรวจรับ: ผ่าน" : "ตีกลับ: ไม่ผ่าน"); onChanged(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
    });
  };
  const addNote = () => {
    if (!needName() || !note.trim()) return;
    startT(async () => {
      try { await shareAddComment(token, task.id, guestName.trim(), note.trim()); setNote(""); toast.success("ส่งโน้ตแล้ว"); onChanged(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
    });
  };

  return (
    <>
      <tr className={cn("align-top transition-colors hover:bg-sky-500/[0.06]", zcls, pending && "opacity-60")}>
        <td className="border-t border-tint/10 px-3 py-2 font-medium text-foreground">
          <div className="flex items-start gap-1.5">
            <button type="button" onClick={() => setOpen((o) => !o)} title="โน้ต/คอมเมนต์" className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 text-muted-foreground transition hover:text-foreground">
              <MessageSquarePlus className="size-3.5" />{task.comments.length > 0 && <span className="text-[10px]">{task.comments.length}</span>}
            </button>
            <span className="line-clamp-2">{task.title}</span>
          </div>
        </td>
        <td className="border-l border-t border-tint/10 px-3 py-2"><span className={cn("inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", st.cls)}>{st.label}</span></td>
        <td className="border-l border-t border-tint/10 px-3 py-2">{pr ? <span className={cn("inline-block whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", pr.cls)}>{pr.label}</span> : <span className="text-muted-foreground/40">—</span>}</td>
        <td className="border-l border-t border-tint/10 px-3 py-2 text-muted-foreground">
          {people.length ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {people.map((p, idx) => (
                <span key={idx} className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Avatar className="size-4"><AvatarImage src={p.image ?? undefined} /><AvatarFallback className="bg-muted text-[8px]">{(p.name || "?")[0]}</AvatarFallback></Avatar>
                  {p.name}
                </span>
              ))}
            </div>
          ) : <span className="text-muted-foreground/40">—</span>}
        </td>
        <td className="whitespace-nowrap border-l border-t border-tint/10 px-3 py-2 text-muted-foreground">{task.dueDate ? formatThaiDateShort(new Date(task.dueDate)) : <span className="text-muted-foreground/40">—</span>}</td>
        <td className="border-l border-t border-tint/10 px-3 py-2">
          {task.uatUrl ? (
            <a href={task.uatUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-sky-600 hover:underline dark:text-sky-300"><Link2 className="size-3.5" /> เปิด</a>
          ) : <span className="text-muted-foreground/40">—</span>}
        </td>
        <td className="border-l border-t border-tint/10 px-3 py-2">
          {/* Only surface acceptance once the work is actually ready to review — otherwise a
              customer sees "รอตรวจ" on every not-started task, which reads as noise/confusion. */}
          {reviewable ? (
            <div className="flex flex-col gap-1">
              {canEdit ? (
                <div className="inline-flex w-fit overflow-hidden rounded-md border border-tint/10">
                  <button type="button" disabled={pending} onClick={() => setVerdict("APPROVED")} title="ผ่าน" className={cn(v === "APPROVED" ? "bg-emerald-500/15 px-1.5 py-1 text-emerald-600 dark:text-emerald-300" : idle)}><Check className="size-3.5" /></button>
                  <button type="button" disabled={pending} onClick={() => setVerdict("REJECTED")} title="ไม่ผ่าน" className={cn("border-l border-tint/10", v === "REJECTED" ? "bg-red-500/15 px-1.5 py-1 text-red-600 dark:text-red-300" : idle)}><X className="size-3.5" /></button>
                </div>
              ) : (
                <span className={cn("inline-block w-fit whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium",
                  v === "APPROVED" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                    : v === "REJECTED" ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300")}>
                  {v === "APPROVED" ? "ผ่าน" : v === "REJECTED" ? "ไม่ผ่าน" : "รอตรวจ"}
                </span>
              )}
              {(task.customerReviewBy || task.customerReviewAt) && (
                <span className="text-[10px] text-muted-foreground">{task.customerReviewBy ?? ""}{task.customerReviewBy && task.customerReviewAt ? " · " : ""}{task.customerReviewAt ? formatThaiDateShort(new Date(task.customerReviewAt)) : ""}</span>
              )}
            </div>
          ) : <span className="text-muted-foreground/40">—</span>}
        </td>
      </tr>
      {open && (
        <tr className={zcls}>
          <td colSpan={7} className="border-t border-tint/10 px-3 py-2">
            <div className="space-y-2 pl-5">
              {task.comments.length > 0 ? task.comments.map((c) => (
                <div key={c.id} className="text-xs">
                  <span className="font-medium text-foreground">{c.authorName ?? "ไม่ระบุชื่อ"}</span>
                  <span className="ml-1.5 text-muted-foreground">{formatThaiDateShort(new Date(c.createdAt))}</span>
                  <p className="whitespace-pre-wrap text-foreground/90">{c.body}</p>
                </div>
              )) : <p className="text-xs text-muted-foreground">ยังไม่มีโน้ต</p>}
              {canEdit && (
                <div className="flex gap-2">
                  <input value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addNote(); } }} placeholder="เพิ่มโน้ต / เหตุผลที่ไม่ผ่าน…" className="min-w-0 flex-1 rounded-md border border-tint/10 bg-background px-2.5 py-1 text-sm outline-none focus:border-tint/30" maxLength={2000} />
                  <Button size="sm" onClick={addNote} disabled={pending || !note.trim()} className="h-7 text-xs">ส่ง</Button>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
