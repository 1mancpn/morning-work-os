"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Share2, Copy, Trash2, Eye, Pencil, Check, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createProjectShare, revokeProjectShare } from "@/lib/actions/project-share";
import { CustomerReviewersEditor } from "@/components/projects/customer-reviewers-editor";

export type ShareLink = { id: string; token: string; mode: string; label: string | null };

export function ProjectShareManager({ projectId, slug, shares, reviewers = [] }: { projectId: string; slug: string; shares: ShareLink[]; reviewers?: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"VIEW" | "EDIT">("VIEW");
  const [label, setLabel] = useState("");
  const [pending, startT] = useTransition();
  const [copied, setCopied] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const urlOf = (token: string) => `${origin}/share/${slug}/${token}`;

  const create = () => startT(async () => {
    try {
      await createProjectShare(projectId, mode, label.trim() || undefined);
      setLabel("");
      toast.success("สร้างลิงก์แชร์แล้ว");
      router.refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
  });

  const copy = async (token: string) => {
    try { await navigator.clipboard.writeText(urlOf(token)); setCopied(token); toast.success("คัดลอกลิงก์แล้ว"); setTimeout(() => setCopied(null), 1500); }
    catch { toast.error("คัดลอกไม่สำเร็จ"); }
  };

  const revoke = (id: string) => startT(async () => {
    try { await revokeProjectShare(id); toast.success("ยกเลิกลิงก์แล้ว"); router.refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); }
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex items-center gap-1.5 rounded-full border border-tint/10 bg-tint/5 px-2.5 py-1 text-xs text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">
          <Share2 className="size-3.5" /> แชร์ให้ลูกค้า{shares.length > 0 && <span className="rounded-full bg-sky-500/15 px-1.5 text-sky-700 dark:text-sky-200">{shares.length}</span>}
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-2xl">
        <DialogHeader><DialogTitle className="flex items-center gap-2 pr-8 text-base"><Share2 className="size-4 shrink-0 text-sky-600 dark:text-sky-300" /> ลิงก์แชร์ความคืบหน้า</DialogTitle></DialogHeader>

        <p className="text-xs text-muted-foreground">คนที่ได้ลิงก์เปิดดูได้โดยไม่ต้องล็อกอิน — เห็นเฉพาะบอร์ดงานของโปรเจกต์นี้ ไม่เห็นข้อมูลภายในอื่น</p>

        {/* Create */}
        <div className="space-y-2.5 rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => setMode("VIEW")} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition", mode === "VIEW" ? "border-sky-400/50 bg-sky-500/10" : "border-tint/10 hover:bg-tint/5")}>
              <Eye className="size-4 shrink-0 text-sky-600 dark:text-sky-300" /><div className="min-w-0"><div className="font-medium text-foreground">ดูอย่างเดียว</div><div className="text-[11px] text-muted-foreground">อ่านได้ แก้ไม่ได้</div></div>
            </button>
            <button type="button" onClick={() => setMode("EDIT")} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition", mode === "EDIT" ? "border-amber-400/50 bg-amber-500/10" : "border-tint/10 hover:bg-tint/5")}>
              <Pencil className="size-4 shrink-0 text-amber-600 dark:text-amber-300" /><div className="min-w-0"><div className="font-medium text-foreground">แก้ไขได้</div><div className="text-[11px] text-muted-foreground">สถานะ · คอมเมนต์ · รายละเอียด</div></div>
            </button>
          </div>
          <div className="flex gap-2">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="ป้ายกำกับ (ไม่บังคับ) เช่น ลูกค้า ACME" maxLength={60} className="min-w-0 flex-1 rounded-lg border border-tint/10 bg-background px-3 py-1.5 text-sm outline-none focus:border-tint/30" />
            <Button size="sm" onClick={create} disabled={pending} className="gap-1.5"><Plus className="size-4" /> สร้างลิงก์</Button>
          </div>
        </div>

        {/* Customer reviewers — the dropdown of names shown on EDIT links when a customer reviews. */}
        <div className="space-y-2 rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
          <div className="text-xs font-medium text-muted-foreground">รายชื่อลูกค้าผู้ตรวจ (UAT) — โผล่เป็น dropdown ให้ลูกค้าเลือกตอนกดตรวจ</div>
          <CustomerReviewersEditor projectId={projectId} reviewers={reviewers} />
        </div>

        {/* Existing */}
        {shares.length > 0 && (
          <div className="space-y-2">
            {shares.map((s) => (
              <div key={s.id} className="flex items-center gap-2 rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2 text-xs">
                <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 font-medium", s.mode === "EDIT" ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-200" : "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-200")}>
                  {s.mode === "EDIT" ? <Pencil className="size-3" /> : <Eye className="size-3" />}{s.mode === "EDIT" ? "แก้ไข" : "ดู"}
                </span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{s.label || urlOf(s.token)}</span>
                <button type="button" onClick={() => copy(s.token)} title="คัดลอกลิงก์" className="shrink-0 rounded p-1 text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">{copied === s.token ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}</button>
                <button type="button" onClick={() => revoke(s.id)} disabled={pending} title="ยกเลิกลิงก์" className="shrink-0 rounded p-1 text-muted-foreground transition hover:bg-red-500/10 hover:text-red-500"><Trash2 className="size-4" /></button>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
