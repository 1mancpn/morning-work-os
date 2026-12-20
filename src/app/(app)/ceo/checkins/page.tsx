import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { startOfDay, subDays } from "date-fns";
import { formatThaiDate, formatTime } from "@/lib/utils";
import { ClipboardList, AlertTriangle, Sunrise, Moon, Users, Building2, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { WorkLocationBadge, CheckinMapLink } from "@/components/checkin/checkin-form";
import { nearestOffice, formatDistance } from "@/lib/checkin/geofence";
import { isOfficeIp } from "@/lib/checkin/office-network";
import { ShieldAlert } from "lucide-react";

const MOOD_EMOJI: Record<number, { emoji: string; label: string }> = {
  1: { emoji: "😞", label: "แย่" },
  2: { emoji: "😐", label: "ไม่ค่อยดี" },
  3: { emoji: "🙂", label: "ปกติ" },
  4: { emoji: "😊", label: "ดี" },
  5: { emoji: "🤩", label: "ดีมาก" },
};

export default async function CeoCheckinsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const { days = "1" } = await searchParams;
  const range = Math.max(1, Math.min(30, Number(days) || 1));
  const since = subDays(startOfDay(new Date()), range - 1);
  const todayStart = startOfDay(new Date());

  const [users, allCheckins] = await Promise.all([
    prisma.user.findMany({
      where: { active: true, status: "APPROVED" },
      select: { id: true, name: true, email: true, image: true, role: true, position: true },
      orderBy: { name: "asc" },
    }),
    prisma.checkIn.findMany({
      where: { createdAt: { gte: since } },
      include: { user: { select: { id: true, name: true, email: true, image: true, role: true, position: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  // Map: userId → { morning?, evening? } for today (keep BOTH if present)
  type TodayEntry = {
    morning?: typeof allCheckins[number];
    evening?: typeof allCheckins[number];
  };
  const todayByUser = new Map<string, TodayEntry>();
  for (const c of allCheckins) {
    if (c.createdAt < todayStart) continue;
    const cur = todayByUser.get(c.userId) ?? {};
    if (c.type === "MORNING") cur.morning = c;
    else if (c.type === "EVENING") cur.evening = c;
    todayByUser.set(c.userId, cur);
  }

  const morningCount = users.filter((u) => todayByUser.get(u.id)?.morning).length;
  const eveningCount = users.filter((u) => todayByUser.get(u.id)?.evening).length;
  const bothCount = users.filter((u) => {
    const e = todayByUser.get(u.id);
    return !!e?.morning && !!e?.evening;
  }).length;
  const missingToday = users.filter((u) => !todayByUser.get(u.id));

  // ที่ทำงานวันนี้ — ยึดจากเช็คอินเช้า (fallback เย็น)
  const locationOf = (uid: string) => {
    const e = todayByUser.get(uid);
    return e?.morning?.workLocation ?? e?.evening?.workLocation ?? null;
  };
  const onsiteCount = users.filter((u) => locationOf(u.id) === "ONSITE").length;
  const wfhCount = users.filter((u) => locationOf(u.id) === "WFH").length;

  // Blockers from BOTH morning and evening of any user today
  const blockers = Array.from(todayByUser.values()).flatMap((e) =>
    [e.morning, e.evening].filter(
      (c): c is NonNullable<typeof c> => !!c && !!c.needsHelp && !!c.blockers,
    ),
  );
  const moods = Array.from(todayByUser.values())
    .flatMap((e) => [e.morning?.mood, e.evening?.mood])
    .filter((m): m is number => typeof m === "number");
  const avgMood = moods.length ? moods.reduce((s, m) => s + m, 0) / moods.length : 0;

  // Previous days (for days > 1)
  const pastCheckins = allCheckins.filter((c) => c.createdAt < todayStart);
  const byDate = new Map<string, typeof allCheckins>();
  for (const c of pastCheckins) {
    const k = c.createdAt.toISOString().slice(0, 10);
    if (!byDate.has(k)) byDate.set(k, []);
    byDate.get(k)!.push(c);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="eyes"
        title="เช็คอินทีม"
        description={`ภาพรวม ${range === 1 ? "วันนี้" : range + " วันล่าสุด"}`}
        actions={
          <div className="flex gap-1.5">
            {[1, 3, 7, 14].map((d) => (
              <Link key={d} href={`/ceo/checkins?days=${d}`}>
                <Badge
                  variant="outline"
                  className={
                    range === d
                      ? "border-tint/30 bg-tint/10 text-foreground"
                      : "border-tint/10 bg-tint/5 text-muted-foreground hover:bg-tint/10"
                  }
                >
                  {d === 1 ? "วันนี้" : `${d} วัน`}
                </Badge>
              </Link>
            ))}
          </div>
        }
      />

      {/* Summary strip */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <SummaryCard
          icon={Sunrise}
          label="เช้า"
          value={`${morningCount}/${users.length}`}
          tone="text-amber-600 dark:text-amber-300"
        />
        <SummaryCard
          icon={Moon}
          label="เย็น"
          value={`${eveningCount}/${users.length}`}
          tone="text-sky-600 dark:text-sky-300"
        />
        <SummaryCard
          icon={Building2}
          label="Onsite / WFH"
          value={`${onsiteCount} / ${wfhCount}`}
          tone="text-emerald-600 dark:text-emerald-300"
        />
        <SummaryCard
          icon={Users}
          label="เช็คอินครบ"
          value={`${bothCount}/${users.length}`}
          tone="text-emerald-600 dark:text-emerald-300"
        />
        <SummaryCard
          icon={AlertTriangle}
          label="ขอความช่วยเหลือ"
          value={blockers.length}
          tone={blockers.length > 0 ? "text-amber-600 dark:text-amber-300" : "text-muted-foreground"}
        />
        <SummaryCard
          icon={ClipboardList}
          label="ยังไม่เช็คอิน"
          value={missingToday.length}
          tone={missingToday.length > 0 ? "text-red-600 dark:text-red-300" : "text-emerald-600 dark:text-emerald-300"}
        />
      </section>

      {avgMood > 0 && (
        <div className="rounded-xl border border-tint/10 bg-tint/[0.02] px-4 py-2 text-xs text-muted-foreground">
          Mood เฉลี่ยทั้งทีม:{" "}
          <span className="font-semibold text-foreground">
            {avgMood.toFixed(1)}/5
          </span>{" "}
          <span className="text-base">{MOOD_EMOJI[Math.round(avgMood)]?.emoji ?? ""}</span>
        </div>
      )}

      {/* Blockers (ถ้ามี) */}
      {blockers.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-600 dark:text-amber-300">
            <AlertTriangle className="size-4" /> ต้องให้ความช่วยเหลือ ({blockers.length})
          </h2>
          <div className="grid gap-2 md:grid-cols-2">
            {blockers.map((c) => (
              <Link key={c.id} href={`/ceo/people/${c.user.id}`}>
                <Card className="border-amber-500/30 bg-amber-500/5 transition-colors hover:border-amber-500/50">
                  <CardContent className="flex items-start gap-3 p-3">
                    <Avatar className="size-8">
                      {c.user.image && <AvatarImage src={c.user.image} alt={c.user.name ?? c.user.email} />}
                      <AvatarFallback className="bg-muted text-xs">{c.user.name?.[0] ?? "?"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-medium">
                        <span>{c.user.name ?? c.user.email}</span>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          {c.type === "MORNING" ? <><Sunrise className="size-3 text-amber-600 dark:text-amber-300" /> เช้า</> : <><Moon className="size-3 text-sky-600 dark:text-sky-300" /> เย็น</>}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-amber-700 dark:text-amber-200">{c.blockers}</div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Today grid */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">
          {formatThaiDate(new Date())}
        </h2>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {users.map((u) => {
            const e = todayByUser.get(u.id) ?? {};
            return (
              <PersonCheckinCard
                key={u.id}
                user={u}
                morning={e.morning ?? null}
                evening={e.evening ?? null}
              />
            );
          })}
        </div>
      </section>

      {/* Previous days (only if days > 1) */}
      {byDate.size > 0 && (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground">วันก่อนหน้า</h2>
          {Array.from(byDate.entries()).map(([date, items]) => (
            <div key={date}>
              <div className="mb-2 text-xs text-muted-foreground">
                {formatThaiDate(new Date(date))} · {items.length} เช็คอิน
              </div>
              <div className="space-y-1">
                {items.map((c) => (
                  <Link key={c.id} href={`/ceo/people/${c.user.id}`}>
                    <div className="flex items-center gap-3 rounded-lg border border-tint/5 bg-tint/[0.02] px-3 py-2 transition-colors hover:bg-tint/5">
                      <Avatar className="size-6">
                        {c.user.image && <AvatarImage src={c.user.image} alt={c.user.name ?? c.user.email} />}
                        <AvatarFallback className="bg-muted text-[10px]">{c.user.name?.[0] ?? "?"}</AvatarFallback>
                      </Avatar>
                      <span className="shrink-0">{c.type === "MORNING" ? <Sunrise className="size-3.5 text-amber-600 dark:text-amber-300" /> : <Moon className="size-3.5 text-sky-600 dark:text-sky-300" />}</span>
                      <span className="w-32 shrink-0 truncate text-sm text-muted-foreground">{c.user.name ?? c.user.email}</span>
                      {c.mood && <span className="shrink-0 text-base">{MOOD_EMOJI[c.mood]?.emoji}</span>}
                      <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                        {c.plan || c.summary || "—"}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {formatTime(c.createdAt)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone = "text-foreground",
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  tone?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
      <div className="flex size-10 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
        <Icon className={`size-5 ${tone}`} />
      </div>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`text-xl font-semibold tabular-nums ${tone}`}>{value}</div>
      </div>
    </div>
  );
}

type PersonCheckinUser = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  position: string | null;
};

type PersonCheckin = {
  id: string;
  type: "MORNING" | "EVENING";
  workLocation: "ONSITE" | "WFH" | null;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  ipAddress: string | null;
  userAgent: string | null;
  mood: number | null;
  plan: string | null;
  summary: string | null;
  blockers: string | null;
  needsHelp: boolean;
  createdAt: Date;
};

function PersonCheckinCard({
  user,
  morning,
  evening,
}: {
  user: PersonCheckinUser;
  morning: PersonCheckin | null;
  evening: PersonCheckin | null;
}) {
  const hasBlocker =
    (!!morning?.needsHelp && !!morning.blockers) ||
    (!!evening?.needsHelp && !!evening.blockers);
  const both = !!morning && !!evening;
  const none = !morning && !evening;

  return (
    <Link href={`/ceo/people/${user.id}`}>
      <Card
        className={cn(
          "border-tint/10 bg-tint/[0.02] transition-colors hover:border-tint/20 hover:bg-tint/[0.04]",
          none && "opacity-50",
          hasBlocker && "border-amber-500/20 bg-amber-500/[0.03]",
        )}
      >
        <CardContent className="p-3">
          <div className="flex items-center gap-3">
            <Avatar className="size-10">
              {user.image && <AvatarImage src={user.image} alt={user.name ?? user.email} />}
              <AvatarFallback className="bg-muted">{user.name?.[0] ?? "?"}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{user.name ?? user.email}</span>
                {none ? (
                  <Badge
                    variant="outline"
                    className="border-red-500/20 bg-red-500/5 text-[10px] text-red-600 dark:text-red-300"
                  >
                    ยังไม่เช็คอิน
                  </Badge>
                ) : (
                  <div className="flex shrink-0 items-center gap-1">
                    <CheckinPip type="MORNING" present={!!morning} mood={morning?.mood ?? null} />
                    <CheckinPip type="EVENING" present={!!evening} mood={evening?.mood ?? null} />
                    {both && (
                      <span
                        className="ml-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"
                        title="ครบทั้งเช้าและเย็น"
                      >
                        ครบ
                      </span>
                    )}
                  </div>
                )}
              </div>
              {user.position && (
                <div className="truncate text-[10px] text-muted-foreground">{user.position}</div>
              )}
            </div>
          </div>

          {(morning || evening) && (
            <div className="mt-2.5 space-y-2 border-t border-tint/5 pt-2.5 text-xs">
              {morning && (
                <CheckinDetail type="MORNING" c={morning} />
              )}
              {evening && (
                <CheckinDetail type="EVENING" c={evening} />
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

function CheckinPip({
  type,
  present,
  mood,
}: {
  type: "MORNING" | "EVENING";
  present: boolean;
  mood: number | null;
}) {
  const isMorning = type === "MORNING";
  const label = isMorning ? "เช้า" : "เย็น";
  return (
    <span
      title={`${label} ${present ? "✓" : "—"}`}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] leading-none",
        present
          ? isMorning
            ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-200"
            : "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-200"
          : "border-tint/5 bg-tint/[0.02] text-muted-foreground",
      )}
    >
      {isMorning ? <Sunrise className="size-3" /> : <Moon className="size-3" />}
      {present && mood ? (
        <span className="text-[11px] leading-none">{MOOD_EMOJI[mood]?.emoji}</span>
      ) : present ? (
        <span>✓</span>
      ) : null}
    </span>
  );
}

// แถบ audit สำหรับเช็คอิน onsite: IP + สถานะเน็ตออฟฟิศ (anti-spoof ชั้น IP)
function OnsiteAudit({ c }: { c: PersonCheckin }) {
  if (!c.ipAddress) return null;
  const onOffice = isOfficeIp(c.ipAddress); // true / false / null(ยังไม่ตั้งค่า)
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] normal-case tracking-normal">
      <span className="font-mono text-muted-foreground">IP {c.ipAddress}</span>
      {onOffice === true && (
        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1 py-0.5 text-emerald-600 dark:text-emerald-300">
          <ShieldAlert className="size-2.5" /> ในเน็ตออฟฟิศ
        </span>
      )}
      {onOffice === false && (
        <span className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-500/15 px-1 py-0.5 font-semibold text-red-600 dark:text-red-300">
          <ShieldAlert className="size-2.5" /> นอกเน็ตออฟฟิศ — น่าสงสัย
        </span>
      )}
    </div>
  );
}

function CheckinDetail({
  type,
  c,
}: {
  type: "MORNING" | "EVENING";
  c: PersonCheckin;
}) {
  const isMorning = type === "MORNING";
  return (
    <div
      className={cn(
        "rounded border p-1.5",
        isMorning
          ? "border-amber-500/10 bg-amber-500/[0.03]"
          : "border-sky-500/10 bg-sky-500/[0.03]",
      )}
    >
      <div className="mb-0.5 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
        <span className="inline-flex items-center gap-1">{isMorning ? <Sunrise className="size-3 text-amber-600 dark:text-amber-300" /> : <Moon className="size-3 text-sky-600 dark:text-sky-300" />}{isMorning ? "เช้า" : "เย็น"}</span>
        <span className="font-mono text-muted-foreground">{formatTime(c.createdAt)}</span>
        {c.workLocation && (
          <span className="normal-case tracking-normal">
            <WorkLocationBadge value={c.workLocation} />
          </span>
        )}
        {c.lat != null && c.lng != null && (
          <span className="inline-flex items-center gap-1 normal-case tracking-normal">
            <CheckinMapLink lat={c.lat} lng={c.lng} />
            <span className="text-[10px] text-muted-foreground">
              {formatDistance(nearestOffice(c.lat, c.lng).distance)} จากออฟฟิศ
            </span>
          </span>
        )}
        {c.mood && (
          <span className="ml-auto text-sm leading-none">{MOOD_EMOJI[c.mood]?.emoji}</span>
        )}
      </div>
      {c.workLocation === "ONSITE" && <OnsiteAudit c={c} />}
      {c.plan && <div className="flex gap-1.5 text-muted-foreground"><ClipboardList className="mt-0.5 size-3 shrink-0 text-muted-foreground" /><span className="line-clamp-2">{c.plan}</span></div>}
      {c.summary && <div className="flex gap-1.5 text-muted-foreground"><FileText className="mt-0.5 size-3 shrink-0 text-muted-foreground" /><span className="line-clamp-2">{c.summary}</span></div>}
      {c.needsHelp && c.blockers && (
        <div className="mt-1 flex items-start gap-1 text-amber-600 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 size-3 shrink-0" />
          <span className="line-clamp-2">{c.blockers}</span>
        </div>
      )}
    </div>
  );
}
