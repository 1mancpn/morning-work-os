"use client";

import { useMemo, useState, useTransition } from "react";
import { ShieldCheck, X } from "lucide-react";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { setProjectBoardManagers } from "@/lib/actions/boards";
import { toast } from "sonner";

type UserOption = { id: string; name: string | null; email: string; image?: string | null };

// Pick who (besides admins and the project owner) may add/remove/rename/reorder
// this project's boards.
export function BoardManagersDialog({
  projectId,
  projectName,
  users,
  currentManagerIds,
}: {
  projectId: string;
  projectName: string;
  users: UserOption[];
  currentManagerIds: string[];
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(currentManagerIds);
  const [pending, start] = useTransition();

  const userById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const nameOf = (id: string) => {
    const u = userById.get(id);
    return u?.name ?? u?.email ?? "ไม่ระบุ";
  };

  const onSave = () => {
    start(async () => {
      try {
        await setProjectBoardManagers(projectId, selected);
        toast.success("อัปเดตสิทธิ์จัดการบอร์ดแล้ว");
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setSelected(currentManagerIds);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full gap-1.5 border-tint/10 bg-tint/5 text-xs">
          <ShieldCheck className="size-3.5" /> สิทธิ์บอร์ด ({currentManagerIds.length})
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>ใครจัดการบอร์ดของ {projectName} ได้</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          ผู้บริหารและเจ้าของโปรเจกต์จัดการบอร์ดได้อยู่แล้ว — เลือกคนเพิ่มเติมที่ให้สิทธิ์ เพิ่ม/ลบ/แก้ไข/จัดลำดับบอร์ดของโปรเจกต์นี้
        </p>

        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-muted-foreground">ผู้ได้สิทธิ์ ({selected.length})</p>
          {selected.length === 0 ? (
            <p className="rounded-md border border-dashed border-tint/10 px-3 py-2 text-xs text-muted-foreground">
              ยังไม่มีใครเพิ่มเติม — เฉพาะผู้บริหาร/เจ้าของเท่านั้นที่จัดการบอร์ดได้
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {selected.map((id) => {
                const u = userById.get(id);
                return (
                  <span
                    key={id}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 py-0.5 pl-1 pr-1 text-xs text-sky-700 dark:text-sky-100"
                  >
                    <Avatar className="size-5 shrink-0">
                      {u?.image && <AvatarImage src={u.image} />}
                      <AvatarFallback className="bg-muted text-[9px]">{nameOf(id)[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <span className="truncate">{nameOf(id)}</span>
                    <button
                      type="button"
                      onClick={() => setSelected(selected.filter((s) => s !== id))}
                      className="shrink-0 rounded-full p-0.5 text-sky-600 dark:text-sky-300/70 transition hover:bg-sky-500/20 hover:text-white"
                      aria-label={`เอา ${nameOf(id)} ออก`}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <UserMultiSelect users={users} value={selected} onChange={setSelected} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            ยกเลิก
          </Button>
          <Button type="button" onClick={onSave} disabled={pending}>
            {pending ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
