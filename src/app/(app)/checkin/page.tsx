import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { workdayRange, WORKDAY_START_HOUR } from "@/lib/checkin/workday";
import { PageHeader } from "@/components/layout/page-header";
import { CheckInForm, WorkLocationBadge, CheckinMapLink } from "@/components/checkin/checkin-form";
import { CheckinHistoryModal } from "@/components/ceo/checkin-history-modal";
import { MOODS } from "@/lib/checkin/moods";
import { Emoji } from "@/components/common/emoji";
import { formatTime, formatThaiDate, cn } from "@/lib/utils";
import { Sunrise, Moon, ClipboardList, FileText, LifeBuoy, Check, Clock } from "lucide-react";
import type { CheckIn } from "@prisma/client";

export default async function CheckInPage() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const userId = session.user.id;

  const { start: dayStart, end: dayEnd } = workdayRange();
  const [today, history] = await Promise.all([
    prisma.checkIn.findMany({
      where: { userId, createdAt: { gte: dayStart, lt: dayEnd } },
      orderBy: { createdAt: "desc" },
    }),
    // The person's own check-in history (last ~200 days) for the "ดูทั้งหมด" modal.
    prisma.checkIn.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 400,
      select: {
        id: true, type: true, createdAt: true, plan: true, summary: true,
        blockers: true, needsHelp: true, mood: true, workLocation: true, lat: true, lng: true,
      },
    }),
  ]);

  const morning = today.find((c) => c.type === "MORNING") ?? null;
  const evening = today.find((c) => c.type === "EVENING") ?? null;

  const historyItems = history.map((c) => ({
    id: c.id,
    type: c.type as "MORNING" | "EVENING",
    createdAt: c.createdAt.toISOString(),
    plan: c.plan,
    summary: c.summary,
    blockers: c.blockers,
    needsHelp: c.needsHelp,
    mood: c.mood,
    workLocation: c.workLocation as "ONSITE" | "WFH" | null,
    lat: c.lat,
    lng: c.lng,
  }));

  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Bangkok",
    }).format(new Date()),
  );
  // ตี5–เที่ยง = เช้า; นอกนั้น (รวมหลังเที่ยงคืนถึงตี5 = เช็คเอาท์ดึก) = เย็น
  const isMorningWindow = hour >= WORKDAY_START_HOUR && hour < 12;
  const suggested = isMorningWindow ? "MORNING" : "EVENING";
  const titleEmoji = isMorningWindow ? "sunFace" : "crescentMoon";

  const toExisting = (c: CheckIn | null) =>
    c
      ? {
          workLocation: c.workLocation,
          lat: c.lat,
          lng: c.lng,
          accuracy: c.accuracy,
          mood: c.mood,
          plan: c.plan,
          summary: c.summary,
          blockers: c.blockers,
          needsHelp: c.needsHelp,
          createdAt: c.createdAt.toISOString(),
        }
      : null;

  return (
    <div className="space-y-6">
      <PageHeader emoji={titleEmoji} title="เช็คอิน" description="บันทึกแผน / สรุปการทำงานประจำวัน" />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <CheckInForm
          defaultType={suggested}
          existingMorning={toExisting(morning)}
          existingEvening={toExisting(evening)}
        />

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">วันนี้</h3>
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] text-muted-foreground">{formatThaiDate(dayStart)}</span>
              {historyItems.length > 0 && <CheckinHistoryModal name="ของฉัน" checkins={historyItems} />}
            </div>
          </div>
          <div className="space-y-3">
            <SlotCard kind="MORNING" record={morning} />
            <SlotCard kind="EVENING" record={evening} />
          </div>
        </div>
      </div>
    </div>
  );
}

function SlotCard({ kind, record }: { kind: "MORNING" | "EVENING"; record: CheckIn | null }) {
  const isMorning = kind === "MORNING";
  const SlotIcon = isMorning ? Sunrise : Moon;
  const label = isMorning ? "เช็คอินเช้า" : "เช็คอินเย็น";
  const sub = isMorning ? "วางแผนวันนี้" : "สรุปวันนี้";
  const accent = isMorning ? "text-amber-600 dark:text-amber-300" : "text-violet-600 dark:text-violet-300";
  const accentBg = isMorning ? "bg-amber-500/10" : "bg-violet-500/10";

  // Pending state — dashed, muted
  if (!record) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-tint/5 text-muted-foreground">
          <SlotIcon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground">{label}</div>
          <div className="text-xs text-muted-foreground">{sub}</div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-tint/10 bg-tint/[0.02] px-2 py-0.5 text-[11px] text-muted-foreground">
          <Clock className="size-3" /> ยังไม่เช็คอิน
        </span>
      </div>
    );
  }

  const moodMeta = record.mood ? MOODS.find((m) => m.n === record.mood) : null;
  const body = isMorning ? record.plan : record.summary;
  const BodyIcon = isMorning ? ClipboardList : FileText;

  return (
    <div className="overflow-hidden rounded-xl border border-tint/10 bg-tint/[0.02]">
      {/* header */}
      <div className="flex items-center gap-3 p-4">
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", accentBg, accent)}>
          <SlotIcon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            {label}
            <span className="inline-flex items-center gap-0.5 text-[11px] font-normal text-emerald-600 dark:text-emerald-400">
              <Check className="size-3" /> เช็คอินแล้ว
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <Clock className="size-3" /> {formatTime(record.createdAt)} น.
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {record.workLocation && <WorkLocationBadge value={record.workLocation} />}
          {record.lat != null && record.lng != null && <CheckinMapLink lat={record.lat} lng={record.lng} />}
        </div>
      </div>

      {/* body */}
      {(moodMeta || body || (record.needsHelp && record.blockers)) && (
        <div className="space-y-2.5 border-t border-tint/10 p-4 text-sm">
          {moodMeta && (
            <div className="flex items-center gap-2">
              <Emoji name={moodMeta.emoji} size={20} />
              <span className="text-muted-foreground">รู้สึก{moodMeta.label}</span>
            </div>
          )}
          {body && (
            <div className="flex items-start gap-2">
              <BodyIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <p className="whitespace-pre-wrap text-foreground/90">{body}</p>
            </div>
          )}
          {record.needsHelp && record.blockers && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/20 bg-amber-500/[0.06] p-2.5 text-amber-700 dark:text-amber-100">
              <LifeBuoy className="mt-0.5 size-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
              <p className="whitespace-pre-wrap">{record.blockers}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
