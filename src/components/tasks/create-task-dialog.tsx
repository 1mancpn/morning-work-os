"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichEditor } from "@/components/common/rich-editor";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { Plus, Upload, X } from "lucide-react";
import { createTask } from "@/lib/actions/tasks";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { PriorityIcon } from "@/components/tasks/priority-icon";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const PRIORITY_TH: Record<string, string> = { URGENT: "เร่งด่วน", HIGH: "สูง", MEDIUM: "ปานกลาง", LOW: "ต่ำ" };
const PRIORITY_CLS: Record<string, string> = {
  URGENT: "text-red-600 dark:text-red-400",
  HIGH: "text-amber-600 dark:text-amber-400",
  MEDIUM: "text-sky-600 dark:text-sky-400",
  LOW: "text-muted-foreground",
};

type EmployeeOption = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  position: string | null;
};

type Member = { id: string; name: string | null; email: string; image: string | null };
type ProjectOption = {
  id: string;
  name: string;
  color: string | null;
  logoUrl?: string | null;
  boards?: { key: string; label: string }[];
  owner?: Member | null;
  members?: Member[];
};

// หัวข้องานแบบ 2 ชั้น (หัวข้อหลัก → หัวข้อย่อย). แก้/เพิ่มได้ตรงนี้ที่เดียว.
const TOPIC_TREE: Record<string, string[]> = {
  "Front-store": ["Front-end", "Back-end", "Bug", "Feedback"],
  "Back-office": ["Front-end", "Back-end", "Bug", "Feedback"],
};

export function CreateTaskDialog({
  canDelegate = false,
  currentUserId,
  defaultProjectId,
}: {
  canDelegate?: boolean;
  currentUserId?: string;
  defaultProjectId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [users, setUsers] = useState<EmployeeOption[] | null>(null);
  const [projects, setProjects] = useState<ProjectOption[] | null>(null);
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [projectId, setProjectId] = useState<string>(defaultProjectId ?? "none");
  const [board, setBoard] = useState<string>("none");
  // หัวข้องานแบบ 2 ชั้น: เลือกหัวข้อหลัก → หัวข้อย่อย (เก็บรวมเป็น tag เดียว)
  const [topicParent, setTopicParent] = useState<string>("");
  const [topicSub, setTopicSub] = useState<string>("");
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [priority, setPriority] = useState("MEDIUM");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (canDelegate && !users) {
      fetch("/api/employees")
        .then((r) => r.json())
        .then((d) => setUsers(d.users ?? []))
        .catch(() => {});
    }
    if (!projects) {
      fetch("/api/projects")
        .then((r) => r.json())
        .then((d) => setProjects(d.projects ?? []))
        .catch(() => {});
    }
  }, [canDelegate, open, users, projects]);

  const onSubmit = async (formData: FormData) => {
    start(async () => {
      try {
        // Keep the description if it has visible text OR embeds an image / attachment link
        // (an image-only description strips to "" but must still be saved).
        const hasContent = description.replace(/<[^>]*>/g, "").trim().length > 0 || /<(img|a)\b/i.test(description);
        const descHtml = hasContent ? description : null;
        const task = await createTask({
          title: formData.get("title"),
          description: descHtml,
          priority,
          dueDate: dueDate ? dueDate.toISOString() : null,
          estimatedMinutes: formData.get("estimatedMinutes") || null,
          assigneeIds, // ว่าง = ทำเอง (server defaults to creator)
          projectId: projectId === "none" ? null : projectId,
          board: board === "none" ? null : board,
          // หัวข้อ → tag เดียว: "หลัก / ย่อย" ถ้ามีย่อย, ไม่งั้นเฉพาะหลัก
          tags: topicParent ? [topicSub ? `${topicParent} / ${topicSub}` : topicParent] : [],
        });

        // Upload attachments if any
        if (files.length > 0 && task?.id) {
          const fd = new FormData();
          for (const f of files) fd.append("files", f);
          const res = await fetch(`/api/tasks/${task.id}/attachments`, {
            method: "POST",
            body: fd,
          });
          if (!res.ok) {
            toast.error("สร้างงานแล้ว แต่อัปโหลดไฟล์ล้มเหลว");
          }
        }

        const others = assigneeIds.filter((id) => id !== currentUserId);
        toast.success(
          others.length > 0
            ? `มอบหมายงานแล้ว — แจ้งเตือน ${others.length} คน${files.length > 0 ? ` (${files.length} ไฟล์)` : ""}`
            : `เพิ่มงานเรียบร้อย${files.length > 0 ? ` (${files.length} ไฟล์)` : ""}`,
        );
        setOpen(false);
        setAssigneeIds([]);
        setProjectId("none");
        setBoard("none");
        setTopicParent("");
        setTopicSub("");
        setDueDate(null);
        setPriority("MEDIUM");
        setDescription("");
        setFiles([]);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      }
    });
  };

  const addFiles = (newFiles: File[]) => {
    if (newFiles.length === 0) return;
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const pasted: File[] = [];
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) pasted.push(f);
      }
    }
    if (pasted.length > 0) {
      e.preventDefault();
      addFiles(pasted);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    addFiles(Array.from(e.dataTransfer.files));
  };

  // Earliest selectable due date = today (no back-dating).
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-1.5">
          <Plus className="size-4" /> เพิ่มงาน
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{canDelegate ? "สร้าง / มอบหมายงาน" : "เพิ่มงานใหม่"}</DialogTitle>
          <DialogDescription>
            {canDelegate ? "มอบหมายให้ตัวเองหรือใครก็ได้ในบริษัท" : "งานที่ต้องทำในวันนี้"}
          </DialogDescription>
        </DialogHeader>
        <form action={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">ชื่องาน</Label>
            <Input id="title" name="title" required placeholder="เช่น review PR #124" autoFocus />
          </div>

          {canDelegate && (() => {
            // Assign to ANYONE active in the company (the server already allows this).
            // Inside a project, members + owner are just sorted to the top for convenience.
            const selProj = projects?.find((p) => p.id === projectId);
            const inProject = projectId !== "none" && !!selProj;
            const candidates = (users ?? []).map((u) => ({ id: u.id, name: u.name, email: u.email, image: u.image }));
            if (inProject) {
              const memberIds = new Set([...(selProj?.owner ? [selProj.owner.id] : []), ...(selProj?.members?.map((m) => m.id) ?? [])]);
              candidates.sort((a, b) => Number(memberIds.has(b.id)) - Number(memberIds.has(a.id)));
            }
            return (
              <div className="space-y-1.5">
                <Label>มอบหมายให้ <span className="font-normal text-muted-foreground">· เลือกได้มากกว่า 1 คน · ว่างไว้ = ทำเอง{inProject ? " · คนในโปรเจกต์อยู่บนสุด" : ""}</span></Label>
                {users === null ? (
                  <p className="text-sm text-muted-foreground">กำลังโหลด...</p>
                ) : candidates.length === 0 ? (
                  <p className="rounded-md border border-dashed border-tint/10 px-3 py-2 text-xs text-muted-foreground">ยังไม่มีพนักงานในระบบ</p>
                ) : (
                  <UserMultiSelect users={candidates} value={assigneeIds} onChange={setAssigneeIds} collapsible placeholder="เลือกคน (หรือว่างไว้ = ทำเอง)" />
                )}
              </div>
            );
          })()}

          {/* โปรเจกต์ + บอร์ด — สัมพันธ์กัน (บอร์ดโผล่เมื่อเลือกโปรเจกต์ที่มีบอร์ด) */}
          {(() => {
            const projectBoards = projects?.find((p) => p.id === projectId)?.boards ?? [];
            const hasBoards = projectId !== "none" && projectBoards.length > 0;
            return (
              <div className={cn("grid gap-3", hasBoards && "sm:grid-cols-2")}>
                <div className="space-y-1.5">
                  <Label>โปรเจกต์</Label>
                  <Select value={projectId} onValueChange={(v) => { setProjectId(v); setBoard("none"); setAssigneeIds([]); }}>
                    <SelectTrigger><SelectValue placeholder={projects === null ? "กำลังโหลด..." : "ไม่กำหนด"} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">ไม่กำหนด</SelectItem>
                      {projects?.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          <span className="flex items-center gap-2">
                            {p.logoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.logoUrl} alt="" className="size-4 shrink-0 rounded border border-tint/10 object-contain" />
                            ) : (
                              <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color ?? "#a1a1aa" }} />
                            )}
                            {p.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {hasBoards && (
                  <div className="space-y-1.5">
                    <Label>บอร์ด (สายงาน)</Label>
                    <Select value={board} onValueChange={setBoard}>
                      <SelectTrigger><SelectValue placeholder="ไม่กำหนด" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">ไม่กำหนด</SelectItem>
                        {projectBoards.map((b) => (
                          <SelectItem key={b.key} value={b.key}>{b.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            );
          })()}

          {/* หัวข้องานแบบ 2 ชั้น — เลือกหัวข้อหลักก่อน แล้วหัวข้อย่อยจะโผล่ให้เลือก */}
          <div className="space-y-2">
            <Label>หัวข้อ</Label>
            <div className="flex flex-wrap gap-2">
              {Object.keys(TOPIC_TREE).map((p) => {
                const on = topicParent === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => { setTopicParent(on ? "" : p); setTopicSub(""); }}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-sm transition",
                      on ? "border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-200" : "border-tint/10 bg-tint/5 text-muted-foreground hover:bg-tint/10 hover:text-foreground",
                    )}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            {topicParent && (TOPIC_TREE[topicParent]?.length ?? 0) > 0 && (
              <div className="ml-1 space-y-1.5 border-l-2 border-amber-400/30 pl-3">
                <div className="text-xs text-muted-foreground">หัวข้อย่อยของ <span className="font-medium text-foreground">{topicParent}</span></div>
                <div className="flex flex-wrap gap-2">
                  {TOPIC_TREE[topicParent].map((s) => {
                    const on = topicSub === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setTopicSub(on ? "" : s)}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-sm transition",
                          on ? "border-sky-400/50 bg-sky-500/10 text-sky-700 dark:text-sky-200" : "border-tint/10 bg-tint/5 text-muted-foreground hover:bg-tint/10 hover:text-foreground",
                        )}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ความสำคัญ + เวลาโดยประมาณ */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>ความสำคัญ</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["URGENT", "HIGH", "MEDIUM", "LOW"] as const).map((p) => (
                    <SelectItem key={p} value={p}>
                      <span className={cn("flex items-center gap-2 font-medium", PRIORITY_CLS[p])}><PriorityIcon priority={p} /> {PRIORITY_TH[p]}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="estimatedMinutes">เวลาโดยประมาณ (นาที)</Label>
              <Input id="estimatedMinutes" name="estimatedMinutes" type="number" min={1} placeholder="30" />
            </div>
          </div>

          {/* กำหนดส่ง — เลือกย้อนหลังไม่ได้ */}
          <div className="space-y-1.5">
            <Label>กำหนดส่ง <span className="font-normal text-muted-foreground">· เลือกวันย้อนหลังไม่ได้</span></Label>
            <DateTimePicker value={dueDate} onChange={(d) => setDueDate(d ?? null)} minDate={todayStart} placeholder="ไม่กำหนด" />
          </div>

          {/* รายละเอียด (ตัวเลือกเสริม — อยู่ล่างเพื่อให้ฟิลด์หลักกรอกง่ายก่อน) */}
          <div className="space-y-1.5">
            <Label>รายละเอียด (ไม่บังคับ)</Label>
            <RichEditor
              value={description}
              onChange={setDescription}
              uploadUrl="/api/uploads/image"
              fileUploadUrl="/api/uploads/file"
              placeholder="บริบท / ลิงก์ / เช็คลิสต์ / รูป — จัดรูปแบบได้"
            />
          </div>

          <div className="space-y-1.5">
            <Label>ไฟล์แนบ (ไม่บังคับ)</Label>
            <div
              onPaste={onPaste}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`flex items-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-xs transition ${
                dragOver
                  ? "border-emerald-400/40 bg-emerald-500/[0.06] text-emerald-700 dark:text-emerald-200"
                  : "border-tint/10 bg-tint/[0.02] text-muted-foreground"
              }`}
              tabIndex={0}
            >
              <input
                ref={fileInput}
                type="file"
                multiple
                hidden
                onChange={(e) => {
                  addFiles(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
              <Upload className="size-4 shrink-0" />
              <span className="flex-1 truncate">
                {dragOver ? "วางไฟล์ที่นี่" : "ลาก / paste รูป / คลิกเพื่อเลือก"}
              </span>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="rounded border border-tint/10 bg-tint/5 px-2 py-0.5 text-[11px] hover:bg-tint/10"
              >
                เลือกไฟล์
              </button>
            </div>
            {files.length > 0 && (
              <ul className="space-y-1 text-xs">
                {files.map((f, i) => (
                  <li
                    key={`${f.name}-${i}`}
                    className="flex items-center gap-2 rounded border border-tint/5 bg-tint/[0.02] px-2 py-1"
                  >
                    <span className="truncate text-muted-foreground">{f.name}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {(f.size / 1024).toFixed(1)} KB
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                      className="ml-auto text-muted-foreground hover:text-red-600 dark:text-red-400"
                      aria-label="ลบไฟล์"
                    >
                      <X className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
