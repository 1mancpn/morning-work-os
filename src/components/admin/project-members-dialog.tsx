"use client";

import { useMemo, useState, useTransition } from "react";
import { Users, X } from "lucide-react";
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
import { setProjectMembers } from "@/lib/actions/projects";
import { toast } from "sonner";

type UserOption = { id: string; name: string | null; email: string; image?: string | null };

export function ProjectMembersDialog({
  projectId,
  projectName,
  users,
  currentMemberIds,
}: {
  projectId: string;
  projectName: string;
  users: UserOption[];
  currentMemberIds: string[];
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(currentMemberIds);
  const [pending, start] = useTransition();

  const userById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const nameOf = (id: string) => {
    const u = userById.get(id);
    return u?.name ?? u?.email ?? "ไม่ระบุ";
  };

  const onSave = () => {
    start(async () => {
      try {
        await setProjectMembers(projectId, selected);
        toast.success("อัปเดตผู้เกี่ยวข้องแล้ว");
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
        if (o) setSelected(currentMemberIds); // reset to latest when reopening
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full gap-1.5 border-tint/10 bg-tint/5 text-xs">
          <Users className="size-3.5" /> ผู้เกี่ยวข้อง ({currentMemberIds.length})
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>ผู้เกี่ยวข้องใน {projectName}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          เลือกคนที่เข้าร่วมโปรเจกต์นี้ — พวกเขาจะเห็นโปรเจกต์นี้ในเมนู &quot;โปรเจกต์&quot; ของตัวเอง
        </p>

        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            ผู้เกี่ยวข้องปัจจุบัน ({selected.length})
          </p>
          {selected.length === 0 ? (
            <p className="rounded-md border border-dashed border-tint/10 px-3 py-2 text-xs text-muted-foreground">
              ยังไม่มีผู้เกี่ยวข้อง — เลือกจากรายชื่อด้านล่าง
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {selected.map((id) => {
                const u = userById.get(id);
                return (
                  <span
                    key={id}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 py-0.5 pl-1 pr-1 text-xs text-emerald-700 dark:text-emerald-100"
                  >
                    <Avatar className="size-5 shrink-0">
                      {u?.image && <AvatarImage src={u.image} />}
                      <AvatarFallback className="bg-muted text-[9px]">{nameOf(id)[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <span className="truncate">{nameOf(id)}</span>
                    <button
                      type="button"
                      onClick={() => setSelected(selected.filter((s) => s !== id))}
                      className="shrink-0 rounded-full p-0.5 text-emerald-600 dark:text-emerald-300/70 transition hover:bg-emerald-500/20 hover:text-white"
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
