"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Users, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { setContentTeam } from "@/lib/actions/content";
import { toast } from "sonner";

type U = { id: string; name: string | null; email: string; image?: string | null };

// Curate which employees appear in content assignee pickers (ผู้รับผิดชอบ ฯลฯ).
export function ContentTeamManager({ allUsers, initial }: { allUsers: U[]; initial: string[] }) {
  const [sel, setSel] = useState<string[]>(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const dirty = JSON.stringify([...sel].sort()) !== JSON.stringify([...initial].sort());

  const save = () => start(async () => {
    try { await setContentTeam(sel); toast.success("บันทึกทีมคอนเทนต์แล้ว"); router.refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
  });

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground"><Users className="size-4 text-sky-600 dark:text-sky-300" /> ทีมคอนเทนต์ <span className="text-xs font-normal text-muted-foreground">({sel.length})</span></div>
        {dirty && <Button type="button" size="sm" className="gap-1.5" onClick={save} disabled={pending}><Check className="size-4" /> {pending ? "กำลังบันทึก…" : "บันทึก"}</Button>}
      </div>
      <p className="mb-2.5 text-[11px] text-muted-foreground">เลือกคนที่จะให้โผล่ในช่องมอบหมายงาน (ผู้รับผิดชอบ/ผู้ทำ/ผู้ตรวจงาน/ผู้โพสต์) · ถ้าไม่เลือกเลย จะแสดงพนักงานทุกคน</p>
      <UserMultiSelect users={allUsers} value={sel} onChange={setSel} />
    </div>
  );
}
