"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Eye, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { updateTabVisibility } from "@/lib/actions/projects";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Member = { id: string; name: string | null; image: string | null };

export function TabVisibilitySettings({
  projectId,
  tabs,
  members,
  initial,
  onClose,
}: {
  projectId: string;
  tabs: { key: string; label: string }[];
  members: Member[];
  initial: Record<string, string[]>;
  onClose: () => void;
}) {
  const [map, setMap] = useState<Record<string, string[]>>(() => JSON.parse(JSON.stringify(initial)));
  const [pending, start] = useTransition();
  const router = useRouter();

  const toggle = (tab: string, userId: string) => {
    setMap((m) => {
      const cur = m[tab] ?? [];
      const next = cur.includes(userId) ? cur.filter((x) => x !== userId) : [...cur, userId];
      return { ...m, [tab]: next };
    });
  };

  const save = () => {
    start(async () => {
      try {
        await updateTabVisibility(projectId, map);
        toast.success("บันทึกการมองเห็นแล้ว");
        onClose();
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-tint/10 bg-card p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Eye className="size-4 text-sky-600 dark:text-sky-300" /> ตั้งค่าการมองเห็นแท็บ</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>
        <p className="mb-3 text-[11px] text-muted-foreground">เลือกสมาชิกที่เห็นแต่ละแท็บ — ไม่เลือกใคร = ทุกคนเห็น · ผู้บริหาร/เจ้าของเห็นทุกแท็บเสมอ</p>

        {members.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">โปรเจกต์นี้ยังไม่มีผู้เกี่ยวข้อง</p>
        ) : (
          <div className="space-y-2">
            {tabs.map((t) => {
              const sel = map[t.key] ?? [];
              return (
                <div key={t.key} className="rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5">
                  <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-foreground">
                    {t.label}
                    <span className={cn("rounded-full px-1.5 py-0.5 text-[10px]", sel.length ? "bg-sky-500/15 text-sky-700 dark:text-sky-200" : "bg-tint/10 text-muted-foreground")}>
                      {sel.length ? `เฉพาะ ${sel.length} คน` : "ทุกคน"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => {
                      const on = sel.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggle(t.key, m.id)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2 text-[11px] transition",
                            on ? "border-sky-400/40 bg-sky-500/15 text-sky-700 dark:text-sky-100" : "border-tint/10 bg-tint/[0.04] text-muted-foreground hover:bg-tint/10",
                          )}
                        >
                          <Avatar className="size-4">
                            {m.image && <AvatarImage src={m.image} />}
                            <AvatarFallback className="bg-muted text-[8px]">{m.name?.[0] ?? "?"}</AvatarFallback>
                          </Avatar>
                          <span className="max-w-[110px] truncate">{m.name ?? "—"}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2 border-t border-tint/10 pt-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" className="gap-1.5" onClick={save} disabled={pending}><Check className="size-4" /> {pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </div>
      </div>
    </div>
  );
}
