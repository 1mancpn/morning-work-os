"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { setTaskAssignees } from "@/lib/actions/tasks";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
// (primary picker is an inline star list — no Select dropdown needed)

type Person = { id: string; name: string | null; image: string | null; email?: string | null };
type UserOption = { id: string; name: string | null; email: string; image?: string | null };

export function TaskAssigneesEditor({
  taskId,
  assignees,
  canEdit,
  candidates,
  primaryId,
}: {
  taskId: string;
  assignees: Person[];
  canEdit: boolean;
  candidates?: UserOption[];
  primaryId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [fetched, setFetched] = useState<UserOption[] | null>(null);
  const [selected, setSelected] = useState<string[]>(assignees.map((a) => a.id));
  const [primary, setPrimary] = useState<string>(primaryId ?? assignees[0]?.id ?? "");
  const [pending, start] = useTransition();
  const router = useRouter();

  // Primary must always be one of the selected people.
  useEffect(() => {
    if (selected.length === 0) { setPrimary(""); return; }
    if (!selected.includes(primary)) setPrimary(selected[0]);
  }, [selected, primary]);

  const personOf = (id: string) => {
    const all = [...(candidates ?? []), ...(fetched ?? []), ...assignees.map((a) => ({ id: a.id, name: a.name, email: a.email ?? "", image: a.image ?? null }))];
    return all.find((x) => x.id === id);
  };

  // Only people in the project can be assigned; fall back to all employees when
  // the task has no project.
  const users = candidates && candidates.length ? candidates : fetched;

  useEffect(() => {
    if (open && (!candidates || candidates.length === 0) && !fetched) {
      fetch("/api/employees")
        .then((r) => r.json())
        .then((d) => setFetched(d.users ?? []))
        .catch(() => {});
    }
  }, [open, candidates, fetched]);

  const onSave = () => {
    if (selected.length === 0) { toast.error("ต้องมีผู้รับผิดชอบหลักอย่างน้อย 1 คน"); return; }
    start(async () => {
      try {
        await setTaskAssignees(taskId, selected, primary || selected[0]);
        toast.success("อัปเดตผู้รับผิดชอบแล้ว");
        setOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {assignees.length === 0 ? (
          <span className="text-sm text-muted-foreground">ยังไม่มีผู้รับผิดชอบ</span>
        ) : (
          assignees.map((a) => {
            const isPrimary = a.id === primaryId;
            return (
              <span key={a.id} className={cn("inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-xs", isPrimary ? "border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-100" : "border-tint/10 bg-tint/5 text-foreground")}>
                <Avatar className="size-5" title={`${a.name ?? "—"}${isPrimary ? " · ผู้รับผิดชอบหลัก" : ""}`}>
                  {a.image && <AvatarImage src={a.image} />}
                  <AvatarFallback className="bg-muted text-[9px]">{a.name?.[0] ?? "?"}</AvatarFallback>
                </Avatar>
                {a.name ?? a.email ?? "—"}
                {isPrimary && <Star className="size-3 fill-amber-400 text-amber-600 dark:text-amber-400" />}
              </span>
            );
          })
        )}
      </div>

      {canEdit && (
        <Dialog
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (o) { setSelected(assignees.map((a) => a.id)); setPrimary(primaryId ?? assignees[0]?.id ?? ""); }
          }}
        >
          <DialogTrigger asChild>
            <button type="button" className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-300 hover:underline">
              <Pencil className="size-3" /> แก้ไขผู้รับผิดชอบ
            </button>
          </DialogTrigger>
          <DialogContent aria-describedby={undefined} className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>ผู้รับผิดชอบงาน</DialogTitle>
            </DialogHeader>
            <p className="text-xs text-muted-foreground">เลือกได้หลายคน · คลิก <Star className="inline size-3 -translate-y-px text-amber-600 dark:text-amber-400" /> เพื่อตั้งเป็น “หลัก”</p>
            <UserMultiSelect users={users ?? []} value={selected} onChange={setSelected} emptyLabel={users === null ? "กำลังโหลด..." : "ไม่มีผู้ใช้"} />
            {selected.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">ผู้รับผิดชอบที่เลือก ({selected.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {selected.map((id) => {
                    const p = personOf(id);
                    const isPrimary = primary === id;
                    return (
                      <span key={id} className={cn("inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-1.5 text-xs", isPrimary ? "border-amber-400/40 bg-amber-500/10 text-amber-700 dark:text-amber-100" : "border-tint/10 bg-tint/5 text-foreground")}>
                        <Avatar className="size-5">
                          {p?.image && <AvatarImage src={p.image} />}
                          <AvatarFallback className="bg-muted text-[9px]">{(p?.name ?? p?.email ?? "?")[0]}</AvatarFallback>
                        </Avatar>
                        <span className="max-w-[110px] truncate">{p?.name ?? p?.email ?? "—"}</span>
                        <button type="button" onClick={() => setPrimary(id)} title={isPrimary ? "ผู้รับผิดชอบหลัก" : "ตั้งเป็นผู้รับผิดชอบหลัก"} className="shrink-0">
                          <Star className={cn("size-3.5 transition", isPrimary ? "fill-amber-400 text-amber-600 dark:text-amber-400" : "text-muted-foreground hover:text-amber-600 dark:text-amber-300")} />
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
              <Button type="button" onClick={onSave} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
