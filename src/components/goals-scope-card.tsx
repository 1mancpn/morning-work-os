"use client";

import { useState, useTransition } from "react";
import type { Goal, GoalScope } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Target, Plus, Check, Trash2, TrendingUp, CalendarRange, Calendar } from "lucide-react";
import { createGoal, updateGoalProgress, deleteGoal } from "@/lib/actions/goals";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const SCOPE_INFO: Record<GoalScope, { label: string; icon: React.ElementType; accent: string; placeholder: string }> = {
  WEEKLY: {
    label: "สัปดาห์นี้",
    icon: Target,
    accent: "from-violet-500/[0.05] border-violet-500/20",
    placeholder: "เช่น ปิดให้ได้ 10 PR",
  },
  MONTHLY: {
    label: "เดือนนี้",
    icon: CalendarRange,
    accent: "from-sky-500/[0.05] border-sky-500/20",
    placeholder: "เช่น ลอนช์ฟีเจอร์ใหม่ 2 อัน",
  },
  QUARTERLY: {
    label: "ไตรมาสนี้",
    icon: Calendar,
    accent: "from-emerald-500/[0.05] border-emerald-500/20",
    placeholder: "เช่น เพิ่มลูกค้าใหม่ 20 ราย",
  },
};

export function GoalsScopeCard({
  scope,
  goals: initial,
  viewOnly = false,
}: {
  scope: GoalScope;
  goals: Goal[];
  viewOnly?: boolean;
}) {
  const [goals, setGoals] = useState(initial);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [pending, start] = useTransition();

  const info = SCOPE_INFO[scope];
  const Icon = info.icon;

  const achieved = goals.filter((g) => g.status === "ACHIEVED").length;
  const avgProgress = goals.length > 0 ? Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length) : 0;

  const onAdd = () => {
    if (!title.trim()) return;
    start(async () => {
      try {
        const g = await createGoal({ title: title.trim(), scope });
        setGoals((prev) => [...prev, g]);
        setTitle("");
        setAdding(false);
        toast.success("เพิ่มเป้าหมายแล้ว");
      } catch (e) { toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  const onProgress = (id: string, value: number) => {
    setGoals((prev) => prev.map((g) => (g.id === id ? { ...g, progress: value, status: value === 100 ? "ACHIEVED" : "ACTIVE" } : g)));
    start(async () => {
      try { await updateGoalProgress(id, value); }
      catch { toast.error("บันทึกไม่ได้"); }
    });
  };

  const onDelete = (id: string) => {
    if (!confirm("ลบเป้าหมายนี้?")) return;
    setGoals((prev) => prev.filter((g) => g.id !== id));
    start(async () => { await deleteGoal(id); });
  };

  return (
    <Card className={cn("border-tint/10 bg-gradient-to-br via-tint/[0.02] to-transparent", info.accent)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Icon className="size-5 text-muted-foreground" />
            เป้าหมาย{info.label}
          </span>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <TrendingUp className="size-3.5" />
            {achieved}/{goals.length} · {avgProgress}%
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {goals.length === 0 && !adding && (
          <p className="py-3 text-center text-sm text-muted-foreground">{viewOnly ? "ยังไม่ได้ตั้ง" : "ตั้งเป้า 1-5 อย่าง"}</p>
        )}

        {goals.map((g) => (
          <GoalRow
            key={g.id}
            goal={g}
            viewOnly={viewOnly}
            onProgress={(v) => onProgress(g.id, v)}
            onDelete={() => onDelete(g.id)}
          />
        ))}

        {!viewOnly && (
          adding ? (
            <div className="flex gap-2 pt-1">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                placeholder={info.placeholder}
                onKeyDown={(e) => { if (e.key === "Enter") onAdd(); if (e.key === "Escape") setAdding(false); }}
              />
              <Button size="sm" onClick={onAdd} disabled={pending || !title.trim()}>
                <Check className="size-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setAdding(false); setTitle(""); }}>ยกเลิก</Button>
            </div>
          ) : (
            <Button
              onClick={() => setAdding(true)}
              variant="outline"
              size="sm"
              className="w-full gap-1.5 border-dashed border-tint/10 bg-tint/[0.02]"
            >
              <Plus className="size-4" /> เพิ่มเป้าหมาย
            </Button>
          )
        )}
      </CardContent>
    </Card>
  );
}

function GoalRow({
  goal,
  viewOnly,
  onProgress,
  onDelete,
}: {
  goal: Goal;
  viewOnly: boolean;
  onProgress: (v: number) => void;
  onDelete: () => void;
}) {
  const achieved = goal.status === "ACHIEVED";
  return (
    <div className={cn("group rounded-lg border border-tint/10 bg-tint/[0.02] p-3", achieved && "border-emerald-500/30 bg-emerald-500/5")}>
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
                      : "border-tint/10 text-muted-foreground hover:text-muted-foreground",
                  )}
                >
                  {p}%
                </button>
              ))}
            </div>
          )}
        </div>
        {!viewOnly && (
          <button onClick={onDelete} className="opacity-0 transition group-hover:opacity-100">
            <Trash2 className="size-4 text-muted-foreground hover:text-red-600 dark:text-red-400" />
          </button>
        )}
      </div>
      {achieved && (
        <Badge variant="outline" className="mt-2 border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 dark:text-emerald-300">
          สำเร็จแล้ว 🎉
        </Badge>
      )}
    </div>
  );
}
