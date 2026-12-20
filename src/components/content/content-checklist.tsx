"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ChecklistEditor, parseChecklist, checklistProgress, type ChecklistItem, type ChecklistMember } from "@/components/common/checklist-editor";
import { setContentChecklist } from "@/lib/actions/content";
import { toast } from "sonner";

const DEFAULTS = [
  "ตรวจข้อความ/สะกดถูกต้อง",
  "รูป/วิดีโอคมชัด ไม่เบลอ ขนาดถูกแพลตฟอร์ม",
  "แคปชัน + แฮชแท็ก + แท็กครบ",
  "ลิงก์/ปุ่ม/CTA ทำงานถูกต้อง",
  "ตรงตามบรีฟและโทนแบรนด์",
  "ขออนุมัติจากผู้ตรวจงานแล้ว",
];

// QA checklist (ตรวจก่อนขึ้นโพสต์จริง) for a content item.
export function ContentChecklist({
  contentId,
  value,
  canEdit,
  members = [],
  currentUserId,
  canOverride = false,
}: {
  contentId: string;
  value: string | null;
  canEdit: boolean;
  members?: ChecklistMember[];
  currentUserId?: string;
  canOverride?: boolean;
}) {
  const [items, setItems] = useState<ChecklistItem[]>(() => parseChecklist(value));
  const [pending, start] = useTransition();
  const router = useRouter();

  const persist = (next: ChecklistItem[]) => {
    const prev = items;
    setItems(next);
    start(async () => {
      try { await setContentChecklist(contentId, JSON.stringify(next)); router.refresh(); }
      catch (e) { setItems(prev); toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  const seed = () => persist(DEFAULTS.map((text) => ({ id: crypto.randomUUID(), text, done: false, reviewers: [] })));
  const { done, total, pct } = checklistProgress(items);

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
      <div className="flex items-center justify-between border-b border-tint/10 px-4 py-2.5">
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground"><ListChecks className="size-4 text-emerald-600 dark:text-emerald-300" /> เช็คลิสต์ก่อนโพสต์</span>
        {total > 0 && <span className="text-xs text-muted-foreground">{done}/{total} · {pct}%</span>}
      </div>
      <div className="space-y-3 p-4">
        {total > 0 && <Progress value={pct} className="h-2" />}
        {items.length === 0 && canEdit && (
          <div className="rounded-lg border border-dashed border-tint/10 py-6 text-center">
            <p className="text-sm text-muted-foreground">ยังไม่มีรายการตรวจ</p>
            <Button type="button" size="sm" className="mt-3 gap-1.5" onClick={seed} disabled={pending}><Plus className="size-4" /> ใส่เช็คลิสต์มาตรฐาน</Button>
          </div>
        )}
        <ChecklistEditor
          items={items}
          onChange={persist}
          canEdit={canEdit}
          members={members}
          currentUserId={currentUserId}
          canOverride={canOverride}
          addPlaceholder="เพิ่มรายการตรวจ…"
          disabled={pending}
        />
      </div>
    </div>
  );
}
