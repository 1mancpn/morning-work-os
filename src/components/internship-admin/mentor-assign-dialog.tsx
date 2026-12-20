"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserPlus, Save, X, Search, Check } from "lucide-react";
import { assignMentor, listMentorCandidates } from "@/lib/actions/intern-mentor";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Candidate = {
  id: string;
  name: string;
  email: string;
  phone: string;
  image: string | null;
  position: string | null;
  department: string | null;
};

export function MentorAssignDialog({
  internshipId,
  initial,
}: {
  internshipId: string;
  initial: {
    mentorName: string | null;
    mentorEmail: string | null;
    mentorPhone: string | null;
  };
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedEmail, setSelectedEmail] = useState<string | null>(initial.mentorEmail);

  useEffect(() => {
    if (!open || candidates !== null) return;
    setLoading(true);
    listMentorCandidates()
      .then(setCandidates)
      .catch(() => toast.error("โหลดรายชื่อพนักงานล้มเหลว"))
      .finally(() => setLoading(false));
  }, [open, candidates]);

  const filtered = (candidates ?? []).filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.position ?? "").toLowerCase().includes(q) ||
      (c.department ?? "").toLowerCase().includes(q)
    );
  });

  const selected = (candidates ?? []).find((c) => c.email === selectedEmail);

  const submit = () => {
    if (!selected) {
      toast.error("กรุณาเลือกพนักงาน");
      return;
    }
    start(async () => {
      try {
        await assignMentor({
          internshipId,
          mentorName: selected.name,
          mentorEmail: selected.email,
          mentorPhone: selected.phone,
        });
        toast.success("จับคู่พี่เลี้ยงแล้ว");
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const clear = () => {
    start(async () => {
      try {
        await assignMentor({
          internshipId,
          mentorName: "",
          mentorEmail: "",
          mentorPhone: "",
        });
        toast.success("ถอดพี่เลี้ยงแล้ว");
        setSelectedEmail(null);
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 text-xs">
          <UserPlus className="size-3.5" />
          {initial.mentorName ? "แก้ไข" : "จับคู่ mentor"}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>จับคู่พี่เลี้ยง</DialogTitle>
          <p className="text-xs text-muted-foreground">เลือกจากพนักงานในระบบ — เมื่อจับคู่แล้ว พี่เลี้ยงจะเห็น นศ. ที่หน้า /mentor และได้รับแจ้งทาง LINE</p>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาด้วย ชื่อ / email / ตำแหน่ง / แผนก"
              className="pl-9"
              autoFocus
            />
          </div>

          <div className="max-h-72 space-y-1 overflow-y-auto rounded-lg border border-tint/10 bg-tint/[0.02] p-1">
            {loading && <div className="p-4 text-center text-xs text-muted-foreground">กำลังโหลด...</div>}
            {!loading && candidates && filtered.length === 0 && (
              <div className="p-4 text-center text-xs text-muted-foreground">
                {query ? "ไม่พบพนักงานที่ตรงกับการค้นหา" : "ยังไม่มีพนักงานในระบบ"}
              </div>
            )}
            {filtered.map((c) => {
              const active = c.email === selectedEmail;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedEmail(c.email)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md p-2 text-left transition",
                    active
                      ? "bg-emerald-500/10 ring-1 ring-emerald-500/40"
                      : "hover:bg-tint/5",
                  )}
                >
                  <Avatar className="size-9 shrink-0">
                    {c.image && <AvatarImage src={c.image} />}
                    <AvatarFallback className="bg-muted text-xs">{c.name[0] ?? "?"}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{c.name}</span>
                      {active && <Check className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />}
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {[c.position, c.department].filter(Boolean).join(" · ") || c.email}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selected && (
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] p-3 text-xs">
              <div className="font-medium text-emerald-700 dark:text-emerald-200">เลือก: {selected.name}</div>
              <div className="mt-1 grid gap-x-3 gap-y-0.5 text-muted-foreground sm:grid-cols-2">
                <span>📧 {selected.email}</span>
                {selected.phone && <span>📞 {selected.phone}</span>}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          {initial.mentorName && (
            <Button
              type="button"
              variant="outline"
              onClick={clear}
              disabled={pending}
              className="mr-auto gap-1.5 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300"
            >
              <X className="size-3.5" /> ถอดออก
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            ยกเลิก
          </Button>
          <Button type="button" onClick={submit} disabled={pending || !selected} className="gap-1.5">
            <Save className="size-4" />
            {pending ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

