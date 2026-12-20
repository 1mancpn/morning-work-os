import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav } from "@/components/layout/tab-nav";
import {
  CheckCircle2,
  AlertCircle,
  Users,
  ListTodo,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TasksOverviewList, type PersonData } from "@/components/ceo/tasks-overview-list";
import { AlertTaskPopover, type AlertTask } from "@/components/ceo/alert-task-popover";

export default async function CeoTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const { filter = "all" } = await searchParams;
  const now = new Date();

  const users = await prisma.user.findMany({
    where: { active: true, status: "APPROVED" },
    orderBy: { name: "asc" },
    include: {
      tasks: {
        where: { source: { not: "JIRA" } },
        orderBy: [{ status: "asc" }, { priority: "desc" }, { dueDate: "asc" }],
        take: 50,
      },
    },
  });

  const userById = new Map(
    users.map((u) => [u.id, { id: u.id, name: u.name, email: u.email, image: u.image }]),
  );
  const allWithUser = users.flatMap((u) =>
    u.tasks.map((t) => ({ ...t, ownerId: u.id })),
  );
  const total = allWithUser.length;
  const done = allWithUser.filter((t) => t.status === "DONE").length;
  const inProgress = allWithUser.filter((t) => t.status === "IN_PROGRESS").length;
  const todo = allWithUser.filter((t) => t.status === "TODO").length;
  const blockedTasks = allWithUser.filter((t) => t.status === "BLOCKED");
  const blocked = blockedTasks.length;
  const overdueTasks = allWithUser.filter(
    (t) => t.status !== "DONE" && t.status !== "CANCELLED" && t.dueDate && t.dueDate < now,
  );
  const overdue = overdueTasks.length;
  const urgentTasks = allWithUser.filter(
    (t) => t.priority === "URGENT" && t.status !== "DONE" && t.status !== "CANCELLED",
  );
  const urgent = urgentTasks.length;

  const toAlertTask = (t: (typeof allWithUser)[number]): AlertTask => ({
    id: t.id,
    title: t.title,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    user: userById.get(t.ownerId)!,
  });
  const sortByDue = (a: AlertTask, b: AlertTask) => {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  };
  const urgentList = urgentTasks.map(toAlertTask).sort(sortByDue);
  const overdueList = overdueTasks.map(toAlertTask).sort(sortByDue);
  const blockedList = blockedTasks.map(toAlertTask).sort(sortByDue);
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

  const serializeTask = (t: (typeof users)[number]["tasks"][number]) => ({
    id: t.id,
    title: t.title,
    priority: t.priority,
    status: t.status,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
  });

  const perUser: PersonData[] = users.map((u) => {
    const tTotal = u.tasks.length;
    const tDone = u.tasks.filter((t) => t.status === "DONE").length;
    const tInProgress = u.tasks.filter((t) => t.status === "IN_PROGRESS").length;
    const tTodo = u.tasks.filter((t) => t.status === "TODO").length;
    const tBlocked = u.tasks.filter((t) => t.status === "BLOCKED").length;
    const tOverdue = u.tasks.filter(
      (t) => t.status !== "DONE" && t.status !== "CANCELLED" && t.dueDate && t.dueDate < now,
    ).length;
    const tUrgent = u.tasks.filter(
      (t) => t.priority === "URGENT" && t.status !== "DONE" && t.status !== "CANCELLED",
    );
    const rate = tTotal > 0 ? Math.round((tDone / tTotal) * 100) : 0;
    const inProgressTasks = u.tasks.filter((t) => t.status === "IN_PROGRESS").slice(0, 3);
    const hasAlert = tOverdue > 0 || tUrgent.length > 0;
    const isIdle = tInProgress === 0 && tTodo > 0;
    return {
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        image: u.image,
        position: u.position,
      },
      stats: {
        total: tTotal,
        done: tDone,
        inProgress: tInProgress,
        todo: tTodo,
        blocked: tBlocked,
        overdue: tOverdue,
        rate,
        urgent: tUrgent.length,
      },
      urgent: tUrgent.map(serializeTask),
      inProgressTasks: inProgressTasks.map(serializeTask),
      hasAlert,
      isIdle,
    };
  });

  const filtered = perUser.filter((p) => {
    if (filter === "overdue") return p.stats.overdue > 0;
    if (filter === "urgent") return p.urgent.length > 0;
    if (filter === "idle") return p.isIdle;
    if (filter === "ontrack") return !p.hasAlert && !p.isIdle && p.stats.total > 0;
    return true;
  });

  const filters = [
    { key: "all", label: "ทั้งหมด", count: perUser.length },
    {
      key: "urgent",
      label: "มีงานด่วน",
      count: perUser.filter((p) => p.urgent.length > 0).length,
      badge: "red" as const,
    },
    {
      key: "overdue",
      label: "มีงานค้าง",
      count: perUser.filter((p) => p.stats.overdue > 0).length,
      badge: "amber" as const,
    },
    {
      key: "idle",
      label: "ยังไม่เริ่มทำ",
      count: perUser.filter((p) => p.isIdle).length,
      badge: "sky" as const,
    },
    {
      key: "ontrack",
      label: "ปกติ",
      count: perUser.filter((p) => !p.hasAlert && !p.isIdle && p.stats.total > 0).length,
      badge: "emerald" as const,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="folderOpen"
        title="ภาพรวมงานทั้งหมด"
        description={`${users.length} คน · ${total} งาน`}
      />

      {/* Alert bar — click any chip to see which tasks */}
      {(urgent > 0 || overdue > 0 || blocked > 0) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-4 py-2.5 text-xs">
          <AlertTriangle className="size-4 text-amber-600 dark:text-amber-300" />
          <span className="font-semibold text-amber-700 dark:text-amber-200">ต้องดู:</span>
          {urgent > 0 && (
            <AlertTaskPopover label={`🚨 ${urgent} URGENT`} tasks={urgentList} tone="red" />
          )}
          {overdue > 0 && (
            <AlertTaskPopover
              label={`⏰ ${overdue} เกินกำหนด`}
              tasks={overdueList}
              tone="red"
            />
          )}
          {blocked > 0 && (
            <AlertTaskPopover
              label={`🛑 ${blocked} ติดขัด`}
              tasks={blockedList}
              tone="orange"
            />
          )}
          <span className="ml-1 text-[10px] text-muted-foreground">(กดดูรายการ)</span>
        </div>
      )}

      {/* Stat cards row */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="พนักงาน" value={users.length} tone="text-foreground" />
        <StatCard icon={ListTodo} label="งานทั้งหมด" value={total} tone="text-sky-600 dark:text-sky-300" />
        <StatCard
          icon={CheckCircle2}
          label="Completion"
          value={`${completionRate}%`}
          sub={`${done} เสร็จ · ${inProgress} ทำอยู่`}
          tone={
            completionRate >= 70
              ? "text-emerald-600 dark:text-emerald-300"
              : completionRate >= 40
                ? "text-amber-600 dark:text-amber-300"
                : "text-red-600 dark:text-red-300"
          }
        />
        <StatCard
          icon={AlertCircle}
          label="ค้างรวม"
          value={overdue}
          sub={overdue > 0 ? "ต้องเร่ง" : "ไม่มีค้าง"}
          tone={overdue > 0 ? "text-red-600 dark:text-red-300" : "text-emerald-600 dark:text-emerald-300"}
        />
      </section>

      {/* Status distribution bar — clean single-line */}
      {total > 0 && (
        <div className="rounded-xl border border-tint/10 bg-tint/[0.02] px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
              <LegendDot color="bg-emerald-500" label={`เสร็จ ${done}`} />
              <LegendDot color="bg-amber-500" label={`ทำอยู่ ${inProgress}`} />
              <LegendDot color="bg-sky-500" label={`รอทำ ${todo}`} />
              <LegendDot color="bg-orange-500" label={`ติดขัด ${blocked}`} />
            </div>
          </div>
          <div className="flex h-2 overflow-hidden rounded-full bg-tint/[0.04]">
            <Segment width={(done / total) * 100} color="bg-emerald-500/80" title={`เสร็จ ${done}`} />
            <Segment width={(inProgress / total) * 100} color="bg-amber-500/80" title={`ทำอยู่ ${inProgress}`} />
            <Segment width={(todo / total) * 100} color="bg-sky-500/60" title={`รอทำ ${todo}`} />
            <Segment width={(blocked / total) * 100} color="bg-orange-500/80" title={`ติดขัด ${blocked}`} />
          </div>
        </div>
      )}

      <TabNav
        basePath="/ceo/tasks"
        paramName="filter"
        current={filter}
        tabs={filters}
      />

      {/* Person cards with search/sort */}
      <TasksOverviewList people={filtered} />
    </div>
  );
}

function Segment({ width, color, title }: { width: number; color: string; title: string }) {
  if (width < 0.5) return null;
  return <div className={color} style={{ width: `${width}%` }} title={title} />;
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", color)} />
      {label}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </div>
      <div className={cn("mt-1 text-2xl font-semibold tabular-nums", tone)}>{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
