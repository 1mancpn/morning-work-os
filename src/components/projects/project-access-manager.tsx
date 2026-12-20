"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, ShieldCheck, Check, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { setMemberPermissions } from "@/lib/actions/projects";
import { PROJECT_CAPS, DEFAULT_MEMBER_CAPS, ALL_CAPS, parseMap, type ProjectCap } from "@/lib/projects/caps";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Member = { id: string; name: string | null; image: string | null; email?: string | null };

function sameSet(a: ProjectCap[], b: ProjectCap[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

export function ProjectAccessManager({
  projectId,
  members,
  ownerId,
  ownerName,
  boardManagerIds = [],
  memberPerms = null,
  onClose,
}: {
  projectId: string;
  members: Member[];
  ownerId: string | null;
  ownerName?: string | null;
  boardManagerIds?: string[];
  memberPerms?: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  // คนที่ตั้งสิทธิ์ได้ = สมาชิกที่ไม่ใช่เจ้าของ (เจ้าของ + ผู้บริหารมีสิทธิ์เต็มเสมอ)
  const editable = useMemo(() => members.filter((m) => m.id !== ownerId), [members, ownerId]);

  const initial = useMemo<Record<string, ProjectCap[]>>(() => {
    const pm = parseMap(memberPerms);
    const out: Record<string, ProjectCap[]> = {};
    for (const m of editable) {
      const explicit = pm[m.id];
      const caps = new Set<ProjectCap>(
        Array.isArray(explicit) ? explicit.filter((c): c is ProjectCap => (ALL_CAPS as string[]).includes(c)) : DEFAULT_MEMBER_CAPS,
      );
      if (boardManagerIds.includes(m.id)) caps.add("board.manage");
      out[m.id] = ALL_CAPS.filter((c) => caps.has(c));
    }
    return out;
  }, [editable, memberPerms, boardManagerIds]);

  const [caps, setCaps] = useState<Record<string, ProjectCap[]>>(() => JSON.parse(JSON.stringify(initial)));

  const toggle = (memberId: string, cap: ProjectCap) => {
    setCaps((prev) => {
      const cur = prev[memberId] ?? [];
      const next = cur.includes(cap) ? cur.filter((c) => c !== cap) : ALL_CAPS.filter((c) => c === cap || cur.includes(c));
      return { ...prev, [memberId]: next };
    });
  };

  const save = () => {
    start(async () => {
      try {
        const changed = editable.filter((m) => !sameSet(caps[m.id] ?? [], initial[m.id] ?? []));
        if (changed.length === 0) { onClose(); return; }
        for (const m of changed) await setMemberPermissions(projectId, m.id, caps[m.id] ?? []);
        toast.success(`บันทึกสิทธิ์ ${changed.length} คนแล้ว`);
        onClose();
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-xl border border-tint/10 bg-card p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-300" /> สิทธิ์รายคนในโปรเจกต์</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
        </div>
        <p className="mb-3 text-[11px] text-muted-foreground">
          เลือกว่าสมาชิกแต่ละคนทำอะไรได้บ้าง · เจ้าของโปรเจกต์และผู้บริหาร (CEO/ADMIN/MANAGER) มีสิทธิ์เต็มเสมอ · ผู้รับผิดชอบการ์ดแก้การ์ดตัวเองได้เสมอ
        </p>

        {ownerId && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-200">
            <Crown className="size-3.5" /> {ownerName ?? "เจ้าของโปรเจกต์"} — เจ้าของ (สิทธิ์เต็ม)
          </div>
        )}

        {editable.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">โปรเจกต์นี้ยังไม่มีสมาชิก (นอกจากเจ้าของ)</p>
        ) : (
          <div className="space-y-2">
            {editable.map((m) => {
              const cur = caps[m.id] ?? [];
              return (
                <div key={m.id} className="rounded-lg border border-tint/10 bg-tint/[0.02] p-2.5">
                  <div className="mb-2 flex items-center gap-2">
                    <Avatar className="size-6">
                      {m.image && <AvatarImage src={m.image} />}
                      <AvatarFallback className="bg-muted text-[9px]">{m.name?.[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <span className="truncate text-sm font-medium text-foreground">{m.name ?? m.email ?? "—"}</span>
                    {cur.length === 0 && <span className="rounded-full bg-tint/10 px-1.5 py-0.5 text-[10px] text-muted-foreground">ดูอย่างเดียว</span>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PROJECT_CAPS.map((c) => {
                      const on = cur.includes(c.key);
                      return (
                        <button
                          key={c.key}
                          type="button"
                          title={c.hint}
                          onClick={() => toggle(m.id, c.key)}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] transition",
                            on ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-100" : "border-tint/10 bg-tint/[0.04] text-muted-foreground hover:bg-tint/10",
                          )}
                        >
                          <span className={cn("flex size-3.5 items-center justify-center rounded border", on ? "border-emerald-400 bg-emerald-500/30" : "border-tint/20")}>{on && <Check className="size-2.5" />}</span>
                          {c.label}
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
