"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { updateProjectDoc } from "@/lib/actions/projects";
import { ShieldCheck, Pencil } from "lucide-react";
import { toast } from "sonner";

type U = { id: string; name: string | null; email: string; image?: string | null };
type GroupKey = "hr" | "ceo";
type Groups = Record<GroupKey, string[]>;

const GROUPS: { key: GroupKey; label: string }[] = [
  { key: "hr", label: "HR" },
  { key: "ceo", label: "CEO" },
];

const arr = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
function parse(v: string | null): Groups {
  try {
    const o = JSON.parse(v || "{}");
    return { hr: arr(o.hr), ceo: arr(o.ceo) };
  } catch {
    return { hr: [], ceo: [] };
  }
}

export function ProjectReviewers({
  projectId,
  value,
  canEdit,
  people = [],
}: {
  projectId: string;
  value: string | null;
  canEdit: boolean;
  people?: U[]; // reviewer users resolved server-side (for display without opening the editor)
}) {
  const [groups, setGroups] = useState<Groups>(() => parse(value));
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Groups>(groups);
  const [users, setUsers] = useState<U[] | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  // Load the company directory only when the edit dialog opens.
  useEffect(() => {
    if (!open || users !== null) return;
    fetch("/api/employees")
      .then((r) => r.json())
      .then((d) => setUsers(d.users ?? []))
      .catch(() => setUsers([]));
  }, [open, users]);

  // Seed the lookup with server-resolved reviewer users; merge the directory once loaded.
  const userMap = new Map<string, U>([...people, ...(users ?? [])].map((u) => [u.id, u]));
  const total = groups.hr.length + groups.ceo.length;

  const save = () =>
    start(async () => {
      try {
        await updateProjectDoc(projectId, "reviewers", JSON.stringify(draft));
        setGroups(draft);
        setOpen(false);
        toast.success("บันทึกผู้ตรวจสอบแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });

  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-300" /> ผู้ตรวจสอบโปรเจกต์
          {total > 0 && <span className="rounded-full bg-tint/10 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">{total}</span>}
        </h3>
        {canEdit && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setDraft(groups)}>
                <Pencil className="size-3.5" /> แก้ไข
              </Button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined} className="max-h-[88dvh] overflow-y-auto overflow-x-hidden sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>ผู้ตรวจสอบโปรเจกต์</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {users === null ? (
                  <p className="text-sm text-muted-foreground">กำลังโหลดรายชื่อ…</p>
                ) : (
                  GROUPS.map((g) => (
                    <div key={g.key} className="space-y-1.5">
                      <label className="text-sm font-medium">{g.label}</label>
                      <UserMultiSelect
                        users={users}
                        value={draft[g.key]}
                        onChange={(ids) => setDraft((d) => ({ ...d, [g.key]: ids }))}
                        collapsible
                        placeholder={`เลือกผู้ตรวจสอบกลุ่ม ${g.label}`}
                      />
                    </div>
                  ))
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={pending}>ยกเลิก</Button>
                <Button type="button" onClick={save} disabled={pending || users === null}>{pending ? "กำลังบันทึก…" : "บันทึก"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <div key={g.key} className="rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</div>
            <ReviewerList ids={groups[g.key]} userMap={userMap} />
          </div>
        ))}
      </div>
    </div>
  );
}

// Render reviewer chips. We may not have the directory loaded yet (it loads on edit),
// so fall back to an initials avatar when a user's details aren't resolved.
function ReviewerList({
  ids,
  userMap,
}: {
  ids: string[];
  userMap: Map<string, U>;
}) {
  if (ids.length === 0) return <p className="text-xs text-muted-foreground">ยังไม่ได้กำหนด</p>;
  return (
    <ul className="space-y-1.5">
      {ids.map((id) => {
        const u = userMap.get(id);
        return (
          <li key={id} className="flex items-center gap-2 text-sm">
            <Avatar className="size-6 shrink-0">
              {u?.image && <AvatarImage src={u.image} />}
              <AvatarFallback className="bg-muted text-[9px]">{u?.name?.[0] ?? "?"}</AvatarFallback>
            </Avatar>
            <span className="min-w-0 truncate text-foreground">{u?.name ?? u?.email ?? "ผู้ใช้"}</span>
          </li>
        );
      })}
    </ul>
  );
}
