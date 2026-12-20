// รายงาน CRM (read-only) — รวมสถิติด้วย prisma groupBy/aggregate + คำนวณใน TS
import { prisma } from "@/lib/prisma";
import { toNum } from "@/lib/crm/money";

// มูลค่า pipeline แยกตามสเตจ (เฉพาะดีลที่ยัง OPEN)
export async function pipelineByStage() {
  const [stages, grouped] = await Promise.all([
    prisma.pipelineStage.findMany({ where: { isActive: true }, orderBy: { order: "asc" }, select: { id: true, label: true, color: true } }),
    prisma.deal.groupBy({ by: ["stageId"], where: { outcome: "OPEN" }, _sum: { amount: true }, _count: { _all: true } }),
  ]);
  const map = new Map(grouped.map((g) => [g.stageId, g]));
  return stages.map((s) => ({
    stageId: s.id,
    label: s.label,
    color: s.color,
    value: toNum(map.get(s.id)?._sum.amount ?? 0),
    count: map.get(s.id)?._count._all ?? 0,
  }));
}

// พยากรณ์รายได้ = ผลรวม amount * probability/100 ของดีลที่ OPEN
export async function forecast() {
  const deals = await prisma.deal.findMany({ where: { outcome: "OPEN" }, select: { amount: true, probability: true } });
  let weighted = 0;
  let total = 0;
  for (const d of deals) {
    const amt = toNum(d.amount);
    total += amt;
    weighted += (amt * d.probability) / 100;
  }
  return { openTotal: total, weighted, count: deals.length };
}

// ชนะ/แพ้
export async function winLoss() {
  const grouped = await prisma.deal.groupBy({ by: ["outcome"], _count: { _all: true }, _sum: { amount: true } });
  const get = (o: string) => grouped.find((g) => g.outcome === o);
  const won = get("WON");
  const lost = get("LOST");
  const wonCount = won?._count._all ?? 0;
  const lostCount = lost?._count._all ?? 0;
  const decided = wonCount + lostCount;
  return {
    won: wonCount,
    lost: lostCount,
    wonValue: toNum(won?._sum.amount ?? 0),
    lostValue: toNum(lost?._sum.amount ?? 0),
    winRate: decided > 0 ? Math.round((wonCount / decided) * 100) : 0,
  };
}

// รายได้ที่ปิดได้ (WON) รายเดือน ย้อนหลัง n เดือน
export async function wonRevenueByMonth(months = 6) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const deals = await prisma.deal.findMany({
    where: { outcome: "WON", closedAt: { gte: start } },
    select: { amount: true, closedAt: true },
  });
  const buckets: { key: string; label: string; value: number }[] = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1) + i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("th-TH", { month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }), value: 0 });
  }
  const idx = new Map(buckets.map((b, i) => [b.key, i]));
  for (const dl of deals) {
    if (!dl.closedAt) continue;
    const k = `${dl.closedAt.getFullYear()}-${dl.closedAt.getMonth()}`;
    const i = idx.get(k);
    if (i != null) buckets[i].value += toNum(dl.amount);
  }
  return buckets;
}

// อัตราทำตาม SLA (เคสที่แก้แล้วและไม่ breach / เคสที่แก้แล้วทั้งหมด)
export async function slaCompliance() {
  const [resolved, breached, openBreached] = await Promise.all([
    prisma.supportCase.count({ where: { status: { in: ["RESOLVED", "CLOSED"] } } }),
    prisma.supportCase.count({ where: { status: { in: ["RESOLVED", "CLOSED"] }, slaBreached: true } }),
    prisma.supportCase.count({ where: { status: { notIn: ["RESOLVED", "CLOSED"] }, slaBreached: true } }),
  ]);
  return {
    resolved,
    breached,
    openBreached,
    compliance: resolved > 0 ? Math.round(((resolved - breached) / resolved) * 100) : 100,
  };
}

// กิจกรรมต่อผู้รับผิดชอบ
export async function activitiesByOwner() {
  const grouped = await prisma.crmActivity.groupBy({ by: ["assigneeId"], _count: { _all: true } });
  const ids = grouped.map((g) => g.assigneeId).filter((x): x is string => !!x);
  const users = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }) : [];
  const nameOf = new Map(users.map((u) => [u.id, u.name ?? "—"]));
  return grouped
    .filter((g) => g.assigneeId)
    .map((g) => ({ userId: g.assigneeId!, name: nameOf.get(g.assigneeId!) ?? "—", count: g._count._all }))
    .sort((a, b) => b.count - a.count);
}
