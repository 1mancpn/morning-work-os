"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, X, Plus, Trash2, RotateCcw, Link2, MessageSquareText } from "lucide-react";
import { cn, formatThaiDateShort } from "@/lib/utils";
import { addReviewItem, deleteReviewItem, requestReReview, setTaskUatUrl } from "@/lib/actions/task-review";

type Item = { id: string; label: string; status: string; note: string | null; reviewedBy: string | null; reviewedAt: string | null };
type CustomerNote = { id: string; authorName: string | null; body: string; createdAt: string };

// Team-side view of a task's customer acceptance: the verdict + the criteria the
// customer ticks (read-only here — the customer ticks them from a share link),
// plus add/remove of criteria and a "send for re-review" reset after rework.
export function TaskReviewPanel({ taskId, canEdit, verdict, reviewedBy, reviewedAt, uatUrl, customerNotes = [], items }: { taskId: string; canEdit: boolean; verdict: string | null; reviewedBy: string | null; reviewedAt: string | null; uatUrl: string | null; customerNotes?: CustomerNote[]; items: Item[] }) {
  const [pending, startT] = useTransition();
  const [newLabel, setNewLabel] = useState("");
  const [uat, setUat] = useState(uatUrl ?? "");

  const saveUat = () => startT(async () => {
    try { await setTaskUatUrl(taskId, uat.trim()); toast.success("บันทึกลิงก์ UAT แล้ว"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
  });

  const add = () => {
    const v = newLabel.trim();
    if (!v) return;
    startT(async () => { try { await addReviewItem(taskId, v); setNewLabel(""); toast.success("เพิ่มหัวข้อตรวจรับแล้ว"); } catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); } });
  };
  const del = (id: string) => startT(async () => { try { await deleteReviewItem(taskId, id); } catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); } });
  const reReview = () => startT(async () => { try { await requestReReview(taskId); toast.success("ส่งให้ลูกค้าตรวจรับใหม่แล้ว"); } catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); } });

  const vBadge = verdict === "APPROVED"
    ? { label: "ลูกค้าตรวจรับแล้ว · ผ่าน", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" }
    : verdict === "REJECTED"
    ? { label: "ลูกค้าตีกลับ · ไม่ผ่าน", cls: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300" }
    : { label: "ยังไม่ส่ง / รอลูกค้าตรวจรับ", cls: "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300" };
  const passCount = items.filter((i) => i.status === "PASS").length;

  return (
    <div className={cn("space-y-3", pending && "opacity-70")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={cn("inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium", vBadge.cls)}>{vBadge.label}</span>
        {(reviewedBy || reviewedAt) && <span className="text-xs text-muted-foreground">โดย {reviewedBy ?? "ลูกค้า"}{reviewedAt ? ` · ${formatThaiDateShort(new Date(reviewedAt))}` : ""}</span>}
      </div>

      {/* UAT link — the live feature URL the customer tests (shown in the share table). */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Link2 className="size-3.5 text-sky-600 dark:text-sky-300" /> ลิงก์ UAT</span>
        {canEdit ? (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <input value={uat} onChange={(e) => setUat(e.target.value)} placeholder="https://… (หน้าฟีเจอร์ให้ลูกค้าทดสอบ)" className="min-w-0 flex-1 rounded-md border border-tint/10 bg-background px-2.5 py-1.5 text-sm outline-none focus:border-tint/30" maxLength={2000} />
            <button type="button" disabled={pending || uat.trim() === (uatUrl ?? "")} onClick={saveUat} className="shrink-0 rounded-md border border-tint/10 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-tint/5 hover:text-foreground disabled:opacity-40">บันทึก</button>
          </div>
        ) : uatUrl ? (
          <a href={uatUrl} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-sm text-sky-600 hover:underline dark:text-sky-300">{uatUrl}</a>
        ) : <span className="text-sm text-muted-foreground/60">— ยังไม่ใส่ —</span>}
      </div>

      {/* Notes the customer left from the share link (also appear in the Comments tab). */}
      {customerNotes.length > 0 && (
        <div className="space-y-2 rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><MessageSquareText className="size-3.5 text-sky-600 dark:text-sky-300" /> ความเห็นจากลูกค้า ({customerNotes.length})</div>
          {customerNotes.map((n) => (
            <div key={n.id} className="text-xs">
              <span className="font-medium text-foreground">{n.authorName ?? "ลูกค้า"}</span>
              <span className="ml-1.5 text-muted-foreground">{formatThaiDateShort(new Date(n.createdAt))}</span>
              <p className="mt-0.5 whitespace-pre-wrap text-foreground/90">{n.body}</p>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 ? (
        <div className="space-y-1.5">
          <div className="text-xs text-muted-foreground">เกณฑ์ตรวจรับ · ลูกค้าติ๊กผ่าน {passCount}/{items.length}</div>
          <ul className="space-y-1.5">
            {items.map((it) => {
              const passed = it.status === "PASS";
              const failed = it.status === "FAIL";
              return (
                <li key={it.id} className="flex items-start gap-2 text-sm">
                  <span className={cn("mt-0.5 inline-flex size-4 shrink-0 items-center justify-center", passed ? "text-emerald-500" : failed ? "text-red-500" : "text-muted-foreground/40")}>
                    {passed ? <Check className="size-3.5" /> : failed ? <X className="size-3.5" /> : <span className="size-2 rounded-full border border-current" />}
                  </span>
                  <span className="min-w-0 flex-1 text-foreground">{it.label}{failed && it.note ? <span className="ml-1 text-red-500">— {it.note}</span> : null}</span>
                  {canEdit && <button type="button" disabled={pending} onClick={() => del(it.id)} className="shrink-0 text-muted-foreground transition hover:text-red-500"><Trash2 className="size-3.5" /></button>}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">ยังไม่มีเกณฑ์ตรวจรับ — เพิ่มสิ่งที่อยากให้ลูกค้าเช็คได้ด้านล่าง แล้วลูกค้าจะติ๊กผ่าน/ไม่ผ่านจากลิงก์แชร์ (แบบแก้ไขได้)</p>
      )}

      {canEdit && (
        <>
          <div className="flex items-center gap-2">
            <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="เพิ่มเกณฑ์ เช่น 'หน้า login ใช้งานได้'" className="min-w-0 flex-1 rounded-md border border-tint/10 bg-background px-2.5 py-1.5 text-sm outline-none focus:border-tint/30" maxLength={300} />
            <button type="button" disabled={pending || !newLabel.trim()} onClick={add} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-tint/10 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-tint/5 hover:text-foreground disabled:opacity-40"><Plus className="size-3.5" /> เพิ่ม</button>
          </div>
          {(verdict || items.some((i) => i.status === "FAIL")) && (
            <button type="button" disabled={pending} onClick={reReview} className="inline-flex items-center gap-1.5 rounded-lg border border-tint/10 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"><RotateCcw className="size-3.5" /> แก้แล้ว — ส่งให้ลูกค้าตรวจรับใหม่</button>
          )}
        </>
      )}
    </div>
  );
}
