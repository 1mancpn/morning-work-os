"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CalendarClock, MessageSquarePlus, Pencil, Check, X, Hash, Flag, LayoutGrid, UserCircle, Users, Clock, PlayCircle, CheckCircle2, Tag, Link2, Paperclip, ListTree, ClipboardCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { descToText } from "@/lib/tasks/desc-text";
import { shareSetTaskStatus, shareAddComment, shareEditTaskDetails, shareSetTaskReview, shareSetReviewItem } from "@/lib/actions/project-share";
import { ShareDescription, STATUS, STATUS_ORDER, PRIORITY } from "@/components/share/share-bits";
import type { ShareTask } from "@/components/share/share-types";

// Customer acceptance (UAT) block — overall ผ่าน/ไม่ผ่าน verdict + per-item checklist.
// Customers act on it only via an EDIT share link; otherwise it is read-only.
function ShareReview({ task, token, canEdit, guestName, onChanged }: { task: ShareTask; token: string; canEdit: boolean; guestName: string; onChanged: () => void }) {
  const [pending, startT] = useTransition();
  const items = task.reviewItems ?? [];
  const verdict = task.customerReview ?? null;
  // Nothing to show: read-only link with no verdict and no checklist.
  if (!canEdit && !verdict && items.length === 0) return null;

  const setVerdict = (v: string) => startT(async () => {
    try { await shareSetTaskReview(token, task.id, v, guestName.trim() || undefined); toast.success(v === "APPROVED" ? "ตรวจรับ: ผ่าน" : "ตรวจรับ: ไม่ผ่าน"); onChanged(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
  });
  const setItem = (id: string, s: string) => startT(async () => {
    try { await shareSetReviewItem(token, task.id, id, s, guestName.trim() || undefined); onChanged(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
  });

  const vBadge = verdict === "APPROVED"
    ? { label: "ลูกค้าตรวจรับแล้ว · ผ่าน", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" }
    : verdict === "REJECTED"
    ? { label: "ลูกค้าตีกลับ · ไม่ผ่าน", cls: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300" }
    : { label: "รอลูกค้าตรวจรับ", cls: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300" };
  const passCount = items.filter((i) => i.status === "PASS").length;

  return (
    <div className={cn("mt-3 rounded-lg border border-tint/10 bg-tint/[0.02] p-3", pending && "opacity-60")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <ClipboardCheck className="size-3.5" /> ตรวจรับงาน {items.length > 0 && <span className="font-normal">(ผ่าน {passCount}/{items.length})</span>}
        </span>
        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", vBadge.cls)}>{vBadge.label}</span>
      </div>

      {items.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {items.map((it) => {
            const passed = it.status === "PASS";
            const failed = it.status === "FAIL";
            return (
              <li key={it.id} className="flex items-start gap-2 text-sm">
                {canEdit ? (
                  <div className="mt-0.5 inline-flex shrink-0 overflow-hidden rounded-md border border-tint/10">
                    <button type="button" disabled={pending} onClick={() => setItem(it.id, passed ? "PENDING" : "PASS")} title="ผ่าน"
                      className={cn("px-1.5 py-0.5 transition", passed ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "text-muted-foreground hover:bg-tint/5")}><Check className="size-3.5" /></button>
                    <button type="button" disabled={pending} onClick={() => setItem(it.id, failed ? "PENDING" : "FAIL")} title="ไม่ผ่าน"
                      className={cn("border-l border-tint/10 px-1.5 py-0.5 transition", failed ? "bg-red-500/15 text-red-600 dark:text-red-300" : "text-muted-foreground hover:bg-tint/5")}><X className="size-3.5" /></button>
                  </div>
                ) : (
                  <span className={cn("mt-0.5 inline-flex size-4 shrink-0 items-center justify-center", passed ? "text-emerald-500" : failed ? "text-red-500" : "text-muted-foreground/40")}>
                    {passed ? <Check className="size-3.5" /> : failed ? <X className="size-3.5" /> : <span className="size-2 rounded-full border border-current" />}
                  </span>
                )}
                <span className={cn("min-w-0 flex-1", passed || failed ? "text-foreground" : "text-muted-foreground")}>{it.label}</span>
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={pending} onClick={() => setVerdict("APPROVED")}
            className={cn("inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition", verdict === "APPROVED" ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border-tint/10 text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-300")}>
            <Check className="size-3.5" /> ผ่าน
          </button>
          <button type="button" disabled={pending} onClick={() => setVerdict("REJECTED")}
            className={cn("inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition", verdict === "REJECTED" ? "border-red-500/50 bg-red-500/15 text-red-700 dark:text-red-300" : "border-tint/10 text-muted-foreground hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-300")}>
            <X className="size-3.5" /> ไม่ผ่าน
          </button>
          {verdict === "REJECTED" && <span className="text-[11px] text-muted-foreground">บอกเหตุผลที่ช่องคอมเมนต์ด้านล่างได้เลย</span>}
        </div>
      )}
    </div>
  );
}

export function TaskCard({ task, token, canEdit, guestName, onChanged, detailed = false }: { task: ShareTask; token: string; canEdit: boolean; guestName: string; onChanged: () => void; detailed?: boolean }) {
  const [pending, startT] = useTransition();
  const [openComment, setOpenComment] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [editing, setEditing] = useState(false);
  const [desc, setDesc] = useState(task.description ?? "");
  const st = STATUS[task.status] ?? STATUS.TODO;
  const pr = PRIORITY[task.priority];
  // Prefer the richer {name,image,primary}[] when present; fall back to name list, then the single primary assignee.
  const assignees: { name: string; image: string | null; primary?: boolean }[] = task.assigneePeople?.length
    ? task.assigneePeople
    : task.assigneeNames?.length
      ? task.assigneeNames.map((n) => ({ name: n, image: null }))
      : task.assigneeName
        ? [{ name: task.assigneeName, image: task.assigneeImage, primary: true }]
        : [];

  const changeStatus = (next: string) => {
    if (next === task.status) return;
    startT(async () => {
      try { await shareSetTaskStatus(token, task.id, next); toast.success("อัปเดตสถานะแล้ว"); onChanged(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
    });
  };

  const submitComment = () => {
    if (!guestName.trim()) { toast.error("กรุณากรอกชื่อของคุณด้านบนก่อน"); return; }
    if (!commentBody.trim()) return;
    startT(async () => {
      try {
        await shareAddComment(token, task.id, guestName.trim(), commentBody.trim());
        setCommentBody(""); setOpenComment(false); toast.success("ส่งคอมเมนต์แล้ว"); onChanged();
      } catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
    });
  };

  const saveDesc = () => {
    startT(async () => {
      try { await shareEditTaskDetails(token, task.id, desc); setEditing(false); toast.success("บันทึกรายละเอียดแล้ว"); onChanged(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
    });
  };

  return (
    <div className={cn("rounded-xl border border-tint/10 bg-tint/[0.02]", detailed ? "p-4 sm:p-5" : "p-3.5", pending && "opacity-60")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className={cn("break-words font-medium text-foreground", detailed && "text-lg font-semibold leading-snug")}>{task.title}</p>
          {!detailed && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {task.assigneeName && (
                <span className="inline-flex items-center gap-1">
                  <Avatar className="size-4"><AvatarImage src={task.assigneeImage ?? undefined} /><AvatarFallback className="bg-muted text-[8px]">{task.assigneeName[0]}</AvatarFallback></Avatar>
                  {task.assigneeName}
                </span>
              )}
              {task.dueDate && <span className="inline-flex items-center gap-1"><CalendarClock className="size-3" /> {formatThaiDateShort(new Date(task.dueDate))}</span>}
            </div>
          )}
        </div>
        {canEdit ? (
          <select
            value={task.status}
            disabled={pending}
            onChange={(e) => changeStatus(e.target.value)}
            className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium outline-none", st.cls)}
          >
            {STATUS_ORDER.map((s) => <option key={s} value={s} className="bg-background text-foreground">{STATUS[s].label}</option>)}
          </select>
        ) : (
          <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium", st.cls)}>{st.label}</span>
        )}
      </div>

      {/* Full metadata — single-card view only */}
      {detailed && (
        <div className="mt-3 space-y-3 border-t border-tint/10 pt-3">
          {/* badges: code · priority · board/stage */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {task.code && <span className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-1.5 py-0.5 font-mono text-muted-foreground"><Hash className="size-3" />{task.code}</span>}
            {pr && <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium", pr.cls)}><Flag className="size-3" />{pr.label}</span>}
            {task.boardLabel && <span className="inline-flex items-center gap-1 rounded-md border border-tint/10 bg-tint/5 px-1.5 py-0.5 text-muted-foreground"><LayoutGrid className="size-3" />{task.boardLabel}{task.stageLabel ? ` · ${task.stageLabel}` : ""}</span>}
          </div>

          {/* people — with employee photos */}
          {(assignees.length > 0 || task.creatorName) && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {assignees.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3.5" /> ผู้รับผิดชอบ</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {assignees.map((a, i) => (
                      <span key={i} className={cn("inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2 text-xs", a.primary ? "border-amber-400/50 bg-amber-500/10" : "border-tint/10 bg-tint/5")}>
                        <Avatar className={cn("size-5", a.primary && "ring-2 ring-amber-400/60")}><AvatarImage src={a.image ?? undefined} /><AvatarFallback className="bg-muted text-[8px]">{(a.name || "?")[0]}</AvatarFallback></Avatar>
                        <span className="font-medium text-foreground">{a.name}</span>
                        {a.primary && <span className="rounded-full bg-amber-500/20 px-1.5 text-[9px] font-semibold text-amber-700 dark:text-amber-200">หลัก</span>}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {task.creatorName && (
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><UserCircle className="size-3.5" /> ผู้สร้าง</span>
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <Avatar className="size-5"><AvatarImage src={task.creatorImage ?? undefined} /><AvatarFallback className="bg-muted text-[8px]">{task.creatorName[0]}</AvatarFallback></Avatar>
                    <span className="text-foreground">{task.creatorName}</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* timeline */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {task.createdAt && <span className="inline-flex items-center gap-1.5"><CalendarClock className="size-3.5" /> สร้าง {formatThaiDateShort(new Date(task.createdAt))}</span>}
            {task.startedAt && <span className="inline-flex items-center gap-1.5"><PlayCircle className="size-3.5 text-sky-500" /> เริ่ม {formatThaiDateShort(new Date(task.startedAt))}</span>}
            {task.dueDate && <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5 text-amber-500" /> กำหนดส่ง {formatThaiDateShort(new Date(task.dueDate))}</span>}
            {task.completedAt && <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-emerald-500" /> เสร็จ {formatThaiDateShort(new Date(task.completedAt))}</span>}
          </div>

          {/* tags */}
          {task.tags && task.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <Tag className="size-3.5 text-muted-foreground" />
              {task.tags.map((t) => <span key={t} className="rounded-full border border-tint/10 bg-tint/5 px-2 py-0.5 text-muted-foreground">{t}</span>)}
            </div>
          )}

          {/* links */}
          {task.links && task.links.length > 0 && (
            <div className="space-y-1">
              {task.links.map((l, i) => (
                <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 max-w-full items-center gap-1.5 text-xs text-sky-600 dark:text-sky-300 hover:underline">
                  <Link2 className="size-3.5 shrink-0" /><span className="min-w-0 truncate">{l.label || l.url}</span>
                </a>
              ))}
            </div>
          )}

          {/* attachments — images inline, other files as download chips (token-gated, no login needed) */}
          {task.attachments && task.attachments.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Paperclip className="size-3.5" /> ไฟล์แนบ ({task.attachments.length})</div>
              {task.attachments.some((a) => a.isImage) && (
                <div className="flex flex-wrap gap-2">
                  {task.attachments.filter((a) => a.isImage).map((a) => (
                    <a key={a.id} href={`/api/share/${token}/attachment/${a.id}`} target="_blank" rel="noopener noreferrer" className="block">
                      <img src={`/api/share/${token}/attachment/${a.id}`} alt={a.filename} loading="lazy" className="max-h-44 max-w-full rounded-lg border border-tint/10 object-cover" />
                    </a>
                  ))}
                </div>
              )}
              {task.attachments.some((a) => !a.isImage) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {task.attachments.filter((a) => !a.isImage).map((a) => (
                    <a key={a.id} href={`/api/share/${token}/attachment/${a.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 truncate rounded-md border border-tint/10 bg-tint/5 px-2 py-0.5 text-muted-foreground hover:bg-tint/10" title={a.filename}><Paperclip className="size-3 shrink-0" />{a.filename}</a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* subtasks */}
          {task.subtasks && task.subtasks.length > 0 && (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><ListTree className="size-3.5" /> งานย่อย ({task.subtasks.length})</div>
              <ul className="space-y-1 pl-1">
                {task.subtasks.map((st2) => {
                  const ss = STATUS[st2.status] ?? STATUS.TODO;
                  return (
                    <li key={st2.id} className="flex items-center gap-2 text-xs">
                      <span className={cn("inline-block size-2 shrink-0 rounded-full", ss.cls)} />
                      <span className="min-w-0 flex-1 truncate text-foreground/90">{st2.title}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{ss.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Details */}
      {editing ? (
        <div className="mt-2.5">
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={4} className="w-full rounded-lg border border-tint/10 bg-background px-3 py-2 text-sm outline-none focus:border-tint/30" placeholder="รายละเอียดงาน…" />
          <div className="mt-1.5 flex gap-2">
            <Button size="sm" onClick={saveDesc} disabled={pending} className="h-7 gap-1 text-xs"><Check className="size-3.5" /> บันทึก</Button>
            <Button size="sm" variant="ghost" onClick={() => { setDesc(task.description ?? ""); setEditing(false); }} className="h-7 gap-1 text-xs"><X className="size-3.5" /> ยกเลิก</Button>
          </div>
        </div>
      ) : descToText(task.description) ? (
        <div className="mt-3">
          {detailed && <div className="mb-1 text-xs font-medium text-muted-foreground">รายละเอียด</div>}
          <ShareDescription html={task.description} />
        </div>
      ) : (
        detailed && <p className="mt-3 text-sm italic text-muted-foreground">— ไม่มีรายละเอียดเพิ่มเติม —</p>
      )}

      {/* Customer acceptance */}
      <ShareReview task={task} token={token} canEdit={canEdit} guestName={guestName} onChanged={onChanged} />

      {/* Comments */}
      {task.comments.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-tint/10 pt-3">
          {task.comments.map((c) => (
            <div key={c.id} className="flex gap-2 text-xs">
              <Avatar className="size-5 shrink-0"><AvatarImage src={c.authorImage ?? undefined} /><AvatarFallback className="bg-muted text-[8px]">{(c.authorName ?? "?")[0]}</AvatarFallback></Avatar>
              <div className="min-w-0 flex-1">
                <span className="font-medium text-foreground">{c.authorName ?? "ไม่ระบุชื่อ"}</span>
                <span className="ml-1.5 text-muted-foreground">{formatThaiDateShort(new Date(c.createdAt))}</span>
                {c.body && <p className="whitespace-pre-wrap break-words text-foreground/90">{c.body}</p>}
                {c.attachments && c.attachments.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {c.attachments.map((a) => a.isImage ? (
                      <a key={a.id} href={`/api/share/${token}/attachment/${a.id}`} target="_blank" rel="noopener noreferrer" className="block">
                        <img src={`/api/share/${token}/attachment/${a.id}`} alt={a.filename} loading="lazy" className="max-h-44 max-w-full rounded-lg border border-tint/10 object-cover" />
                      </a>
                    ) : (
                      <a key={a.id} href={`/api/share/${token}/attachment/${a.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 truncate rounded-md border border-tint/10 bg-tint/5 px-2 py-1 text-[11px] text-muted-foreground hover:bg-tint/10"><Paperclip className="size-3 shrink-0" />{a.filename}</a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit actions */}
      {canEdit && (
        <div className="mt-3 flex flex-wrap gap-3 text-xs">
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 text-muted-foreground transition hover:text-foreground"><Pencil className="size-3.5" /> แก้รายละเอียด</button>
          )}
          {!openComment && (
            <button type="button" onClick={() => setOpenComment(true)} className="inline-flex items-center gap-1 text-muted-foreground transition hover:text-foreground"><MessageSquarePlus className="size-3.5" /> คอมเมนต์</button>
          )}
        </div>
      )}
      {canEdit && openComment && (
        <div className="mt-2">
          <textarea value={commentBody} onChange={(e) => setCommentBody(e.target.value)} rows={2} className="w-full rounded-lg border border-tint/10 bg-background px-3 py-2 text-sm outline-none focus:border-tint/30" placeholder="พิมพ์คอมเมนต์…" />
          <div className="mt-1.5 flex gap-2">
            <Button size="sm" onClick={submitComment} disabled={pending || !commentBody.trim()} className="h-7 gap-1 text-xs">ส่ง</Button>
            <Button size="sm" variant="ghost" onClick={() => { setCommentBody(""); setOpenComment(false); }} className="h-7 text-xs">ยกเลิก</Button>
          </div>
        </div>
      )}
    </div>
  );
}
