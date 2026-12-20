"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ChecklistEditor, parseChecklist, checklistProgress, type ChecklistItem, type ChecklistMember } from "@/components/common/checklist-editor";
import { updateProjectDoc } from "@/lib/actions/projects";
import { toast } from "sonner";

const DEFAULTS = [
  "ตั้งค่า DNS / โดเมน",
  "ติดตั้ง SSL (HTTPS)",
  "ตั้งค่า environment variables (prod)",
  "สำรองข้อมูล (backup) ก่อนขึ้นระบบ",
  "Smoke test บน production",
  "ตั้งค่า monitoring / alert",
  "ตรวจ performance / load",
  "เตรียมแผน rollback",
  "ทดสอบ payment / integration จริง",
  "แจ้งทีม/ลูกค้า วันเวลา go-live",
];

export function ProjectChecklist({
  projectId,
  field,
  value,
  canEdit,
  members = [],
  currentUserId,
  canOverride = false,
}: {
  projectId: string;
  field: "golive";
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
    setItems(next);
    start(async () => {
      try {
        await updateProjectDoc(projectId, field, JSON.stringify(next));
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const seed = () => persist(DEFAULTS.map((text) => ({ id: crypto.randomUUID(), text, done: false, reviewers: [] })));
  const { done, total, pct } = checklistProgress(items);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 font-semibold text-foreground"><ListChecks className="size-4 text-emerald-600 dark:text-emerald-300" /> ความพร้อม Go-live</span>
          <span className="text-muted-foreground">{done}/{total} · {pct}%</span>
        </div>
        <Progress value={pct} className="h-2" />
      </div>

      {items.length === 0 && canEdit && (
        <div className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-8 text-center">
          <p className="text-sm text-muted-foreground">ยังไม่มีรายการ</p>
          <Button type="button" size="sm" className="mt-3 gap-1.5" onClick={seed} disabled={pending}>
            <Plus className="size-4" /> เพิ่มเช็คลิสต์มาตรฐาน go-live
          </Button>
        </div>
      )}

      <ChecklistEditor
        items={items}
        onChange={persist}
        canEdit={canEdit}
        members={members}
        currentUserId={currentUserId}
        canOverride={canOverride}
        disabled={pending}
      />
    </div>
  );
}
