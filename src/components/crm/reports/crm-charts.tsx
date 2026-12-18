"use client";

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { formatTHB } from "@/lib/crm/money";
import { colorHex } from "@/lib/crm/colors";

type Pipeline = { stageId: string; label: string; color: string; value: number; count: number };
type Forecast = { openTotal: number; weighted: number; count: number };
type WinLoss = { won: number; lost: number; wonValue: number; lostValue: number; winRate: number };
type Month = { key: string; label: string; value: number };
type Sla = { resolved: number; breached: number; openBreached: number; compliance: number };
type Owner = { userId: string; name: string; count: number };

export type CrmReportData = {
  pipeline: Pipeline[];
  forecast: Forecast;
  winLoss: WinLoss;
  wonByMonth: Month[];
  sla: Sla;
  byOwner: Owner[];
};

const EMERALD = "#10b981";
const ROSE = "#f43f5e";
const AXIS = "var(--muted-foreground)";

const axisTick = { fontSize: 11, fill: "currentColor" as const };

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-tint/10 bg-tint/[0.02] p-4">
      <h2 className="mb-3 text-sm font-semibold text-foreground">{title}</h2>
      {children}
    </div>
  );
}

function moneyTooltip(value: number | string | readonly (number | string)[]) {
  return [formatTHB(Array.isArray(value) ? value[0] : value), ""] as [string, string];
}

export function CrmCharts({ data }: { data: CrmReportData }) {
  const { pipeline, winLoss, wonByMonth, sla, byOwner } = data;

  const winLossData = [
    { name: "ปิดสำเร็จ", value: winLoss.won, fill: EMERALD },
    { name: "ไม่สำเร็จ", value: winLoss.lost, fill: ROSE },
  ];
  const hasWinLoss = winLoss.won + winLoss.lost > 0;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard title="มูลค่า Pipeline ตามสเตจ">
        {pipeline.length === 0 ? (
          <Empty />
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={pipeline} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={axisTick} stroke={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={axisTick} stroke={AXIS} tickLine={false} axisLine={false} width={48} />
              <Tooltip formatter={moneyTooltip as never} cursor={{ fill: "rgba(127,127,127,0.06)" }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {pipeline.map((p) => (
                  <Cell key={p.stageId} fill={colorHex(p.color)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="รายได้ที่ปิดได้รายเดือน">
        {wonByMonth.every((m) => m.value === 0) ? (
          <Empty />
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={wonByMonth} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="label" tick={axisTick} stroke={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={axisTick} stroke={AXIS} tickLine={false} axisLine={false} width={48} />
              <Tooltip formatter={moneyTooltip as never} cursor={{ stroke: "var(--border)" }} />
              <Line type="monotone" dataKey="value" stroke={EMERALD} strokeWidth={2} dot={{ r: 3, fill: EMERALD }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="อัตราชนะ/แพ้ดีล">
        {hasWinLoss ? (
          <div className="flex items-center gap-4">
            <ResponsiveContainer width="60%" height={220}>
              <PieChart>
                <Pie
                  data={winLossData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={2}
                  stroke="none"
                >
                  {winLossData.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2 text-sm">
              <div className="text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-300">{winLoss.winRate}%</div>
              <div className="text-xs text-muted-foreground">อัตราชนะ</div>
              <div className="flex items-center gap-2 text-xs">
                <span className="size-2 rounded-full" style={{ backgroundColor: EMERALD }} />
                ปิดสำเร็จ {winLoss.won} ({formatTHB(winLoss.wonValue)})
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="size-2 rounded-full" style={{ backgroundColor: ROSE }} />
                ไม่สำเร็จ {winLoss.lost} ({formatTHB(winLoss.lostValue)})
              </div>
            </div>
          </div>
        ) : (
          <Empty />
        )}
      </ChartCard>

      <ChartCard title="การทำตาม SLA">
        <div className="flex h-[220px] flex-col items-center justify-center gap-2 text-center">
          <div
            className={`text-6xl font-bold tabular-nums ${
              sla.compliance >= 90
                ? "text-emerald-600 dark:text-emerald-300"
                : sla.compliance >= 70
                ? "text-amber-600 dark:text-amber-300"
                : "text-rose-600 dark:text-rose-300"
            }`}
          >
            {sla.compliance}%
          </div>
          <div className="text-xs text-muted-foreground">SLA Compliance · จากเคสที่ปิดแล้ว {sla.resolved} เคส</div>
          <div className="mt-2 flex gap-4 text-xs">
            <div>
              <div className="font-semibold tabular-nums text-rose-600 dark:text-rose-300">{sla.breached}</div>
              <div className="text-muted-foreground">เกิน SLA (ปิดแล้ว)</div>
            </div>
            <div>
              <div className="font-semibold tabular-nums text-amber-600 dark:text-amber-300">{sla.openBreached}</div>
              <div className="text-muted-foreground">เกิน SLA (ค้างอยู่)</div>
            </div>
          </div>
        </div>
      </ChartCard>

      <div className="lg:col-span-2">
        <ChartCard title="กิจกรรมต่อผู้รับผิดชอบ">
          {byOwner.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(160, byOwner.length * 38)}>
              <BarChart data={byOwner} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tick={axisTick} stroke={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={axisTick} stroke={AXIS} tickLine={false} axisLine={false} width={120} />
                <Tooltip cursor={{ fill: "rgba(127,127,127,0.06)" }} />
                <Bar dataKey="count" fill={colorHex("sky")} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function Empty() {
  return <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">ยังไม่มีข้อมูล</div>;
}
