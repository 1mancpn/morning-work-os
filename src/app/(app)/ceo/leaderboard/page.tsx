import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/layout/page-header";
import { ArrowRight } from "lucide-react";
import { getPersonKpi, getKpiScorecard, type KpiWindow } from "@/lib/kpi";
import { cn } from "@/lib/utils";

const WINDOW_LABELS: Record<KpiWindow, string> = {
  week: "สัปดาห์นี้",
  month: "เดือนนี้",
  "90d": "90 วัน",
};

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ window?: string; sort?: string }> }) {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const sp = await searchParams;
  const window: KpiWindow = sp.window === "week" || sp.window === "90d" ? sp.window : "month";
  const sort = sp.sort ?? "overall";

  const users = await prisma.user.findMany({
    where: { active: true, status: "APPROVED" },
    orderBy: { name: "asc" },
    include: { team: true },
  });

  const rows = await Promise.all(
    users.map(async (u) => {
      const kpi = await getPersonKpi(u.id);
      const { rows: scoreRows, summary } = await getKpiScorecard(u.id, kpi, window);
      const byKey = Object.fromEntries(scoreRows.map((r) => [r.key, r]));
      return { user: u, kpi, scoreRows, summary, byKey };
    }),
  );

  // Team averages
  const avgOnTime = avg(rows.map((r) => percentNum(r.byKey.onTime?.actual)).filter(nn));
  const avgCycle = avg(rows.map((r) => parseHours(r.byKey.cycle?.actual)).filter(nn));
  const avgThroughput = avg(rows.map((r) => parseThroughput(r.byKey.throughput?.actual))) ?? 0;
  const avgProb = avg(rows.map((r) => r.summary.overallProbability));

  // Sort
  const sorted = [...rows].sort((a, b) => {
    switch (sort) {
      case "onTime":
        return (percentNum(b.byKey.onTime?.actual) ?? -1) - (percentNum(a.byKey.onTime?.actual) ?? -1);
      case "cycle":
        return (parseHours(a.byKey.cycle?.actual) ?? 999999) - (parseHours(b.byKey.cycle?.actual) ?? 999999);
      case "throughput":
        return parseThroughput(b.byKey.throughput?.actual) - parseThroughput(a.byKey.throughput?.actual);
      case "atRisk":
        return b.summary.atRiskCount - a.summary.atRiskCount;
      case "name":
        return (a.user.name ?? "").localeCompare(b.user.name ?? "");
      default:
        return b.summary.overallProbability - a.summary.overallProbability;
    }
  });

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="hundred"
        title="Leaderboard"
        description={`ภาพรวม KPI ทุกคน · ${WINDOW_LABELS[window]} · ${rows.length} คน`}
      />

      {/* Window + sort tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-md border border-tint/10 p-0.5">
          {(["week", "month", "90d"] as KpiWindow[]).map((w) => (
            <Link
              key={w}
              href={`/ceo/leaderboard?window=${w}&sort=${sort}`}
              className={cn(
                "rounded px-3 py-1 text-xs transition",
                window === w ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground",
              )}
            >
              {WINDOW_LABELS[w]}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>เรียงตาม:</span>
          <div className="flex rounded-md border border-tint/10 p-0.5">
            {[
              { k: "overall", l: "โอกาสผ่าน" },
              { k: "onTime", l: "On-time" },
              { k: "throughput", l: "Throughput" },
              { k: "cycle", l: "Cycle" },
              { k: "atRisk", l: "เสี่ยง" },
              { k: "name", l: "ชื่อ" },
            ].map((s) => (
              <Link
                key={s.k}
                href={`/ceo/leaderboard?window=${window}&sort=${s.k}`}
                className={cn(
                  "rounded px-2.5 py-1 transition",
                  sort === s.k ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground",
                )}
              >
                {s.l}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Team averages */}
      <Card className="border-tint/10 bg-gradient-to-br from-amber-500/[0.05] to-transparent">
        <CardContent className="grid grid-cols-2 gap-0 p-0 sm:grid-cols-4">
          <Stat label="โอกาสผ่านเฉลี่ย" value={avgProb != null ? `${Math.round(avgProb)}%` : "—"} tone="text-amber-600 dark:text-amber-300" />
          <Stat label="On-time เฉลี่ย" value={avgOnTime != null ? `${Math.round(avgOnTime)}%` : "—"} tone="text-emerald-600 dark:text-emerald-300" />
          <Stat label="Cycle เฉลี่ย" value={avgCycle != null ? `${Math.round(avgCycle)}h` : "—"} tone="text-sky-600 dark:text-sky-300" />
          <Stat label="Throughput เฉลี่ย" value={`${avgThroughput.toFixed(1)}`} tone="text-violet-600 dark:text-violet-300" />
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-tint/10 bg-tint/[0.02]">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-sm">
              <thead>
                <tr className="border-b border-tint/10 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2 text-left">#</th>
                  <th className="px-4 py-2 text-left">ชื่อ</th>
                  <th className="px-3 py-2 text-right">On-time</th>
                  <th className="px-3 py-2 text-right">Cycle</th>
                  <th className="px-3 py-2 text-right">Throughput</th>
                  <th className="px-3 py-2 text-right">Goals</th>
                  <th className="px-3 py-2 text-right">Attend.</th>
                  <th className="px-3 py-2 text-right">โอกาสผ่าน</th>
                  <th className="px-3 py-2 text-right">เสี่ยง</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tint/5">
                {sorted.map((r, idx) => (
                  <tr key={r.user.id} className="transition hover:bg-tint/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Avatar className="size-7">
                          {r.user.image && <AvatarImage src={r.user.image} />}
                          <AvatarFallback className="bg-muted text-xs">{r.user.name?.[0] ?? "?"}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{r.user.name ?? r.user.email}</div>
                          <div className="truncate text-[10px] text-muted-foreground">
                            {r.user.position ?? ""}{r.user.team ? ` · ${r.user.team.name}` : ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <Cell row={r.byKey.onTime} />
                    <Cell row={r.byKey.cycle} />
                    <Cell row={r.byKey.throughput} />
                    <Cell row={r.byKey.goals} />
                    <Cell row={r.byKey.attendance} />
                    <td className="px-3 py-3 text-right">
                      <span className={cn("font-mono font-semibold tabular-nums", probTone(r.summary.overallProbability))}>
                        {r.summary.overallProbability}%
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      {r.summary.atRiskCount > 0 ? (
                        <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-300">
                          {r.summary.atRiskCount}
                        </Badge>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/ceo/people/${r.user.id}?window=${window}`}
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        ดู <ArrowRight className="size-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Cell({ row }: { row: { actual: string; status: "good" | "warn" | "bad" | "na" } | undefined }) {
  if (!row) return <td className="px-3 py-3 text-right text-muted-foreground">—</td>;
  const tone =
    row.status === "good" ? "text-emerald-600 dark:text-emerald-300"
    : row.status === "warn" ? "text-amber-600 dark:text-amber-300"
    : row.status === "bad" ? "text-red-600 dark:text-red-300"
    : "text-muted-foreground";
  return (
    <td className={cn("px-3 py-3 text-right font-mono text-xs tabular-nums", tone)}>
      {row.actual}
    </td>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="flex flex-col gap-1 border-tint/5 p-4 [&:not(:last-child)]:border-r">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("text-2xl font-semibold tabular-nums", tone)}>{value}</div>
    </div>
  );
}

function probTone(p: number) {
  if (p >= 75) return "text-emerald-600 dark:text-emerald-300";
  if (p >= 50) return "text-amber-600 dark:text-amber-300";
  return "text-red-600 dark:text-red-300";
}

function percentNum(s: string | undefined): number | null {
  if (!s || s === "—") return null;
  const m = s.match(/(\d+)/);
  return m ? Number(m[1]) : null;
}

function parseHours(s: string | undefined): number | null {
  if (!s || s === "—") return null;
  const m = s.match(/(\d+)h/);
  return m ? Number(m[1]) : null;
}

function parseThroughput(s: string | undefined): number {
  if (!s) return 0;
  const m = s.match(/^(\d+)/);
  return m ? Number(m[1]) : 0;
}

function avg(arr: number[]): number | null {
  if (arr.length === 0) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function nn<T>(v: T | null): v is T {
  return v != null;
}
