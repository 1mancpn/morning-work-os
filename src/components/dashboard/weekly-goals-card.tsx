"use client";

import { useState, useTransition } from "react";
import type { Goal, GoalScope } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Target, Plus, Check, Trash2, TrendingUp } from "lucide-react";
import { createGoal, updateGoalProgress, deleteGoal } from "@/lib/actions/goals";
import { GoalHistoryModal } from "@/components/dashboard/goal-history-modal";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  GoalCommentSection,
  type GoalCommentData,
} from "@/components/dashboard/goal-comment-section";

export type GoalWithComments = Goal & { comments?: GoalCommentData[] };

const SCOPE_META: Record<GoalScope, { title: string; placeholder: string; empty: string; tint: string; gradient: string }> = {
  WEEKLY: {
    title: "เป้าหมายสัปดาห์นี้",
    placeholder: "เช่น ปิดให้ได้ 10 PR",
    empty: "ตั้งเป้าหมาย 1-5 อย่างสำหรับสัปดาห์นี้",
    tint: "text-violet-600 dark:text-violet-300",
    gradient: "from-violet-500/[0.05]",
  },
  MONTHLY: {
    title: "เป้าหมายเดือนนี้",
    placeholder: "เช่น ปล่อย feature A",
    empty: "ตั้งเป้าหมายใหญ่ๆ สำหรับเดือนนี้",
    tint: "text-sky-600 dark:text-sky-300",
    gradient: "from-sky-500/[0.05]",
  },
  QUARTERLY: {
    title: "เป้าหมายไตรมาสนี้",
    placeholder: "เช่น launch product X",
    empty: "ตั้งเป้าหมายใหญ่สำหรับไตรมาสนี้",
    tint: "text-amber-600 dark:text-amber-300",
    gradient: "from-amber-500/[0.05]",
  },
};

export function WeeklyGoalsCard({
  goals: initial,
  viewOnly = false,
  scope = "WEEKLY",
  currentUserId,
  currentUserName = null,
  currentUserImage = null,
  currentUserRole = "EMPLOYEE",
  currentUserEmail = null,
}: {
  goals: GoalWithComments[];
  viewOnly?: boolean;
  scope?: GoalScope;
  currentUserId?: string;
  currentUserName?: string | null;
  currentUserImage?: string | null;
  currentUserRole?: string;
  currentUserEmail?: string | null;
}) {
  const [goals, setGoals] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pending, start] = useTransition();
  const meta = SCOPE_META[scope];

  const achieved = goals.filter((g) => g.status === "ACHIEVED").length;
  const avgProgress =
    goals.length > 0 ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length) : 0;

  const onAdd = () => {
    if (!title.trim()) return;
    start(async () => {
      try {
        const g = await createGoal({
          title: title.trim(),
          description: description.trim() || null,
          scope,
        });
        setGoals((prev) => [...prev, g]);
        setTitle("");
        setDescription("");
        setAdding(false);
        toast.success("เพิ่มเป้าหมายแล้ว");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const onProgress = (id: string, value: number) => {
    setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, progress: value, status: value === 100 ? "ACHIEVED" : "ACTIVE" } : g)));
    start(async () => {
      try {
        await updateGoalProgress(id, value);
      } catch {
        toast.error("บันทึกไม่ได้");
      }
    });
  };

  const onDelete = (id: string) => {
    if (!confirm("ลบเป้าหมายนี้?")) return;
    setGoals((prev) => prev.filter((g) => g.id !== id));
    start(async () => {
      await deleteGoal(id);
    });
  };

  return (
    <Card className={cn("border-tint/10 bg-gradient-to-br via-tint/[0.02] to-transparent", meta.gradient)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Target className={cn("size-5", meta.tint)} />
            <span>{meta.title}</span>
          </span>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><TrendingUp className="size-3.5" /> {achieved}/{goals.length} สำเร็จ · {avgProgress}%</span>
            <GoalHistoryModal scope={scope} userId={currentUserId} />
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {goals.length === 0 && !adding && (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {viewOnly ? "ยังไม่ได้ตั้งเป้าหมาย" : meta.empty}
          </p>
        )}

        {goals.map((g) => (
          <GoalRow
            key={g.id}
            goal={g}
            viewOnly={viewOnly}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            currentUserImage={currentUserImage}
            currentUserRole={currentUserRole}
            currentUserEmail={currentUserEmail}
            onProgress={(v) => onProgress(g.id, v)}
            onDelete={() => onDelete(g.id)}
          />
        ))}

        {!viewOnly && (
          <>
            {adding ? (
              <div className="space-y-2 rounded-lg border border-tint/10 bg-tint/[0.03] p-3">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  autoFocus
                  placeholder={meta.placeholder}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) onAdd(); if (e.key === "Escape") setAdding(false); }}
                />
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="รายละเอียด (ไม่บังคับ) — เช่น กลยุทธ์ ตัวชี้วัด เหตุผล"
                  maxLength={500}
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setAdding(false); setTitle(""); setDescription(""); }}>
                    ยกเลิก
                  </Button>
                  <Button size="sm" onClick={onAdd} disabled={pending || !title.trim()} className="gap-1">
                    <Check className="size-4" /> บันทึก
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                onClick={() => setAdding(true)}
                variant="outline"
                size="sm"
                className="w-full gap-1.5 border-dashed border-tint/10 bg-tint/[0.02] hover:bg-tint/5"
              >
                <Plus className="size-4" /> เพิ่มเป้าหมาย
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function GoalRow({
  goal,
  viewOnly,
  currentUserId,
  currentUserName,
  currentUserImage,
  currentUserRole,
  currentUserEmail,
  onProgress,
  onDelete,
}: {
  goal: GoalWithComments;
  viewOnly: boolean;
  currentUserId?: string;
  currentUserName?: string | null;
  currentUserImage?: string | null;
  currentUserRole?: string;
  currentUserEmail?: string | null;
  onProgress: (v: number) => void;
  onDelete: () => void;
}) {
  const achieved = goal.status === "ACHIEVED";
  return (
    <div
      className={cn(
        "group rounded-lg border border-tint/10 bg-tint/[0.02] p-3 transition-colors",
        achieved && "border-emerald-500/30 bg-emerald-500/5",
      )}
    >
      <div className="flex items-start gap-2">
        <button
          onClick={() => !viewOnly && onProgress(achieved ? 0 : 100)}
          disabled={viewOnly}
          className={cn(
            "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition",
            achieved ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300" : "border-tint/20 hover:border-tint/50",
          )}
        >
          {achieved && <Check className="size-3" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className={cn("text-sm font-medium leading-snug", achieved && "line-through text-muted-foreground")}>
            {goal.title}
          </div>
          {goal.description && (
            <div className={cn("mt-1 whitespace-pre-line text-xs text-muted-foreground", achieved && "line-through")}>
              {goal.description}
            </div>
          )}
          <div className="mt-2 flex items-center gap-2">
            <Progress value={goal.progress} className="h-1.5 flex-1" />
            <span className="w-10 text-right font-mono text-[11px] tabular-nums text-muted-foreground">{goal.progress}%</span>
          </div>
          {!viewOnly && !achieved && (
            <div className="mt-2 flex gap-1">
              {[25, 50, 75, 100].map((p) => (
                <button
                  key={p}
                  onClick={() => onProgress(p)}
                  className={cn(
                    "rounded border px-2 py-0.5 text-[10px] transition",
                    goal.progress >= p
                      ? "border-violet-500/40 bg-violet-500/20 text-violet-700 dark:text-violet-200"
                      : "border-tint/10 text-muted-foreground hover:border-tint/20 hover:text-muted-foreground",
                  )}
                >
                  {p}%
                </button>
              ))}
            </div>
          )}
        </div>
        {!viewOnly && (
          <button
            onClick={onDelete}
            className="opacity-0 transition group-hover:opacity-100"
            aria-label="ลบ"
          >
            <Trash2 className="size-4 text-muted-foreground hover:text-red-600 dark:text-red-400" />
          </button>
        )}
      </div>
      {achieved && (
        <Badge variant="outline" className="mt-2 border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 dark:text-emerald-300">
          สำเร็จแล้ว 🎉
        </Badge>
      )}
      {currentUserId && (
        <GoalCommentSection
          goalId={goal.id}
          currentUserId={currentUserId}
          currentUserName={currentUserName ?? null}
          currentUserImage={currentUserImage ?? null}
          currentUserRole={currentUserRole ?? "EMPLOYEE"}
          currentUserEmail={currentUserEmail ?? null}
          comments={goal.comments ?? []}
        />
      )}
    </div>
  );
}
