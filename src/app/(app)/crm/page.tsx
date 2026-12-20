import { auth } from "@/lib/auth";
import { canAccessCrm } from "@/lib/crm/access";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import {
  Users,
  Briefcase,
  TrendingUp,
  Trophy,
  LifeBuoy,
  AlertTriangle,
  FileText,
  BarChart3,
  Settings,
  ArrowRight,
} from "lucide-react";
import { forecast, pipelineByStage, winLoss, slaCompliance } from "@/lib/crm/reports";
import { formatTHB } from "@/lib/crm/money";
import { colorDot } from "@/lib/crm/colors";
import { cn } from "@/lib/utils";

export default async function CrmDashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canAccessCrm(session.user)) redirect("/dashboard");

  const [fc, pipeline, wl, sla, customers, openDeals, openCases, breachedOpen] = await Promise.all([
    forecast(),
    pipelineByStage(),
    winLoss(),
    slaCompliance(),
    prisma.customer.count(),
    prisma.deal.count({ where: { outcome: "OPEN" } }),
    prisma.supportCase.count({ where: { status: { notIn: ["RESOLVED", "CLOSED"] } } }),
    prisma.supportCase.count({ where: { status: { notIn: ["RESOLVED", "CLOSED"] }, slaBreached: true } }),
  ]);

  const maxPipeline = Math.max(1, ...pipeline.map((p) => p.value));

  return (
    <div className="space-y-6">
      <PageHeader title="ภาพรวม CRM" description="สรุปลูกค้า ดีล รายได้ และเคสซัพพอร์ตทั้งหมด" />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard icon={Users} label="ลูกค้าทั้งหมด" value={customers} tone="neutral" />
        <StatCard icon={Briefcase} label="ดีลที่เปิดอยู่" value={openDeals} tone="sky" />
        <StatCard icon={TrendingUp} label="Pipeline ถ่วงน้ำหนัก" value={formatTHB(fc.weighted)} tone="violet" />
        <StatCard icon={Trophy} label="อัตราชนะ" value={`${wl.winRate}%`} tone="emerald" />
        <StatCard icon={LifeBuoy} label="เคสค้าง" value={openCases} tone={openCases > 0 ? "amber" : "neutral"} />
        <StatCard
          icon={AlertTriangle}
          label="SLA Compliance"
          value={`${sla.compliance}%`}
          tone={sla.compliance >= 90 ? "emerald" : sla.compliance >= 70 ? "amber" : "rose"}
        />
      </div>

      <Card className="border-tint/10 bg-tint/[0.02]">
        <CardContent className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <BarChart3 className="size-4 text-muted-foreground" /> มูลค่า Pipeline ตามสเตจ
            </h2>
            <span className="text-xs text-muted-foreground">เปิดอยู่ {breachedOpen > 0 ? `· ${breachedOpen} เคส SLA เกิน` : ""}</span>
          </div>
          {pipeline.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">ยังไม่มีสเตจในไปป์ไลน์</p>
          ) : (
            <div className="space-y-2.5">
              {pipeline.map((p) => (
                <div key={p.stageId} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-foreground">
                      <span className={cn("size-2 rounded-full", colorDot(p.color))} />
                      {p.label}
                      <span className="text-muted-foreground">· {p.count} ดีล</span>
                    </span>
                    <span className="font-mono tabular-nums text-muted-foreground">{formatTHB(p.value)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-tint/5">
                    <div
                      className={cn("h-full rounded-full", colorDot(p.color))}
                      style={{ width: `${Math.max(2, Math.round((p.value / maxPipeline) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <QuickLink href="/crm/customers" icon={Users} title="ลูกค้า" desc="ฐานข้อมูลลูกค้าและผู้ติดต่อ" />
        <QuickLink href="/crm/deals" icon={Briefcase} title="ดีล" desc="โอกาสการขายและไปป์ไลน์" />
        <QuickLink href="/crm/documents" icon={FileText} title="เอกสาร" desc="ใบเสนอราคา/ใบแจ้งหนี้/ใบเสร็จ" />
        <QuickLink href="/crm/support" icon={LifeBuoy} title="ซัพพอร์ต" desc="เคสและ SLA" />
        <QuickLink href="/crm/reports" icon={BarChart3} title="รายงาน" desc="กราฟและสถิติเชิงลึก" />
        <QuickLink href="/crm/settings" icon={Settings} title="ตั้งค่า" desc="สเตจไปป์ไลน์และ SLA" />
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  tone: "neutral" | "sky" | "violet" | "emerald" | "amber" | "rose";
}) {
  const toneMap: Record<string, { ring: string; bg: string; text: string; icon: string }> = {
    neutral: { ring: "border-tint/10", bg: "bg-tint/[0.02]", text: "text-foreground", icon: "text-muted-foreground" },
    sky: { ring: "border-sky-500/20", bg: "bg-sky-500/[0.04]", text: "text-sky-600 dark:text-sky-300", icon: "text-sky-600 dark:text-sky-400" },
    violet: { ring: "border-violet-500/20", bg: "bg-violet-500/[0.04]", text: "text-violet-600 dark:text-violet-300", icon: "text-violet-600 dark:text-violet-400" },
    emerald: { ring: "border-emerald-500/20", bg: "bg-emerald-500/[0.04]", text: "text-emerald-600 dark:text-emerald-300", icon: "text-emerald-600 dark:text-emerald-400" },
    amber: { ring: "border-amber-500/20", bg: "bg-amber-500/[0.04]", text: "text-amber-600 dark:text-amber-300", icon: "text-amber-600 dark:text-amber-400" },
    rose: { ring: "border-rose-500/20", bg: "bg-rose-500/[0.04]", text: "text-rose-600 dark:text-rose-300", icon: "text-rose-600 dark:text-rose-400" },
  };
  const t = toneMap[tone];
  return (
    <div className={cn("rounded-xl border p-4", t.ring, t.bg)}>
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <Icon className={cn("size-3", t.icon)} />
        {label}
      </div>
      <div className={cn("mt-1.5 truncate text-xl font-semibold tabular-nums sm:text-2xl", t.text)}>{value}</div>
    </div>
  );
}

function QuickLink({
  href,
  icon: Icon,
  title,
  desc,
}: {
  href: string;
  icon: React.ElementType;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl border border-tint/10 bg-tint/[0.02] p-4 transition hover:bg-tint/5"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-tint/10 bg-tint/5 text-muted-foreground group-hover:text-foreground">
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-medium text-foreground group-hover:text-sky-600 dark:group-hover:text-sky-300">{title}</div>
        <div className="truncate text-xs text-muted-foreground">{desc}</div>
      </div>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
    </Link>
  );
}
