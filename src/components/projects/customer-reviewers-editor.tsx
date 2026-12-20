"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setProjectCustomerReviewers } from "@/lib/actions/task-review";

// Team-managed list of customer reviewer names. These become the dropdown a customer
// picks from when they tick ผ่าน/ไม่ผ่าน on an EDIT share link. Reused on the project
// summary tab and in the "แชร์ให้ลูกค้า" dialog.
export function CustomerReviewersEditor({ projectId, reviewers, canEdit = true }: { projectId: string; reviewers: string[]; canEdit?: boolean }) {
  const router = useRouter();
  const [pending, startT] = useTransition();
  const [names, setNames] = useState<string[]>(reviewers);
  const [newName, setNewName] = useState("");

  const save = (next: string[]) => {
    setNames(next);
    startT(async () => {
      try { await setProjectCustomerReviewers(projectId, next); router.refresh(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "ไม่สำเร็จ"); setNames(reviewers); }
    });
  };
  const add = () => { const n = newName.trim(); if (!n || names.includes(n)) { setNewName(""); return; } save([...names, n]); setNewName(""); };
  const remove = (n: string) => save(names.filter((x) => x !== n));

  return (
    <div className="space-y-2">
      {names.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {names.map((n) => (
            <span key={n} className="inline-flex items-center gap-1 rounded-full border border-tint/10 bg-tint/5 px-2 py-0.5 text-xs text-foreground">
              {n}
              {canEdit && <button type="button" disabled={pending} onClick={() => remove(n)} className="text-muted-foreground transition hover:text-red-500"><Trash2 className="size-3" /></button>}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">ยังไม่มีรายชื่อ — เพิ่มชื่อลูกค้าที่จะกดตรวจรับ</p>
      )}
      {canEdit && (
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
            placeholder="เพิ่มชื่อลูกค้า เช่น คุณเอ (บริษัทลูกค้า)"
            maxLength={80}
            className="min-w-0 flex-1 rounded-lg border border-tint/10 bg-background px-3 py-1.5 text-sm outline-none focus:border-tint/30"
          />
          <Button size="sm" variant="outline" onClick={add} disabled={pending || !newName.trim()} className="gap-1.5"><Plus className="size-4" /> เพิ่ม</Button>
        </div>
      )}
    </div>
  );
}
