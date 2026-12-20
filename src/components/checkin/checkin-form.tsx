"use client";

import { useState, useTransition, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatTime } from "@/lib/utils";
import { submitCheckIn } from "@/lib/actions/checkin";
import { toast } from "sonner";
import {
  Lock,
  LifeBuoy,
  Building2,
  House,
  MapPin,
  LocateFixed,
  Loader2,
  AlertTriangle,
  Sunrise,
  Moon,
} from "lucide-react";
import { Emoji } from "@/components/common/emoji";
import { Checkbox } from "@/components/ui/checkbox";
import { nearestOffice, formatDistance, type NearestOffice } from "@/lib/checkin/geofence";
import { MOODS } from "@/lib/checkin/moods";

export type WorkLocation = "ONSITE" | "WFH";

const WORK_LOCATIONS: Array<{
  value: WorkLocation;
  label: string;
  icon: typeof Building2;
}> = [
  { value: "ONSITE", label: "Onsite (เข้าออฟฟิศ)", icon: Building2 },
  { value: "WFH", label: "WFH (ทำที่บ้าน)", icon: House },
];

export type ExistingCheckIn = {
  workLocation: WorkLocation | null;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  mood: number | null;
  plan: string | null;
  summary: string | null;
  blockers: string | null;
  needsHelp: boolean;
  createdAt: string; // ISO
} | null;

// สถานะการขอตำแหน่ง GPS (ใช้ตอนเลือก ONSITE)
type GeoState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ok"; lat: number; lng: number; accuracy: number; nearest: NearestOffice }
  | { status: "error"; message: string };

export function WorkLocationBadge({ value }: { value: WorkLocation }) {
  const onsite = value === "ONSITE";
  const Icon = onsite ? Building2 : House;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium",
        onsite
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200"
          : "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-200",
      )}
    >
      <Icon className="size-3" />
      {onsite ? "Onsite" : "WFH"}
    </span>
  );
}

// ลิงก์เปิดพิกัดใน Google Maps (แผนที่ภายนอก เปิดแท็บใหม่)
export function CheckinMapLink({
  lat,
  lng,
  className,
}: {
  lat: number;
  lng: number;
  className?: string;
}) {
  return (
    <a
      href={`https://www.google.com/maps?q=${lat},${lng}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-200 hover:bg-sky-500/20",
        className,
      )}
    >
      <MapPin className="size-3" /> ดูแผนที่
    </a>
  );
}

export function CheckInForm({
  defaultType,
  existingMorning,
  existingEvening,
}: {
  defaultType: "MORNING" | "EVENING";
  existingMorning: ExistingCheckIn;
  existingEvening: ExistingCheckIn;
}) {
  // เช็คเอาท์เย็นได้ต่อเมื่อเช็คอินเช้าแล้ว — ถ้ายังไม่เช็คอินเช้า บังคับเริ่มที่ "เช้า"
  const eveningGated = !existingMorning;
  const [type, setType] = useState<"MORNING" | "EVENING">(
    eveningGated ? "MORNING" : defaultType,
  );
  const [workLocation, setWorkLocation] = useState<WorkLocation | null>(null);
  const [geo, setGeo] = useState<GeoState>({ status: "idle" });
  const [mood, setMood] = useState<number | null>(null);
  const [needsHelp, setNeedsHelp] = useState(false);
  const [pending, start] = useTransition();

  const existing = type === "MORNING" ? existingMorning : existingEvening;
  const locked = !!existing;

  // ขอพิกัด GPS จากเบราว์เซอร์ (ต้องเป็น HTTPS) แล้วคำนวณระยะถึงออฟฟิศ
  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeo({ status: "error", message: "อุปกรณ์/เบราว์เซอร์นี้ไม่รองรับ GPS" });
      return;
    }
    setGeo({ status: "loading" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setGeo({
          status: "ok",
          lat: latitude,
          lng: longitude,
          accuracy,
          nearest: nearestOffice(latitude, longitude),
        });
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? "ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง — เปิด Location ให้เว็บนี้ในเบราว์เซอร์แล้วลองใหม่"
            : err.code === err.TIMEOUT
              ? "หาตำแหน่งไม่ทัน ลองใหม่อีกครั้ง (ออกไปที่โล่งจะจับ GPS ได้ไวขึ้น)"
              : "หาตำแหน่งไม่สำเร็จ ลองใหม่อีกครั้ง";
        setGeo({ status: "error", message });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }, []);

  // เลือก onsite/WFH — onsite จะเริ่มขอ GPS ทันที, WFH ไม่ต้องใช้ตำแหน่ง
  const chooseWorkLocation = useCallback(
    (v: WorkLocation) => {
      setWorkLocation(v);
      if (v === "ONSITE") requestLocation();
      else setGeo({ status: "idle" });
    },
    [requestLocation],
  );

  const onSubmit = (formData: FormData) => {
    if (locked) return;
    if (!workLocation) {
      toast.error("กรุณาเลือกว่า onsite หรือ WFH ก่อนเช็คอิน");
      return;
    }
    if (workLocation === "ONSITE") {
      if (geo.status === "loading") {
        toast.error("กำลังหาตำแหน่ง รอสักครู่แล้วกดอีกครั้ง");
        return;
      }
      if (geo.status !== "ok") {
        toast.error("ต้องเปิด GPS เพื่อเช็คอินแบบ onsite");
        return;
      }
      if (!geo.nearest.within) {
        toast.error(
          `อยู่นอกพื้นที่ออฟฟิศ — ห่าง ${geo.nearest.office.name} ${formatDistance(geo.nearest.distance)}`,
        );
        return;
      }
    }
    const coords =
      workLocation === "ONSITE" && geo.status === "ok"
        ? { lat: geo.lat, lng: geo.lng, accuracy: geo.accuracy }
        : { lat: null, lng: null, accuracy: null };
    start(async () => {
      try {
        await submitCheckIn({
          type,
          workLocation,
          ...coords,
          mood,
          plan: formData.get("plan"),
          summary: formData.get("summary"),
          blockers: needsHelp ? formData.get("blockers") : null,
          needsHelp,
        });
        toast.success(
          needsHelp
            ? "บันทึกเช็คอิน + ขอความช่วยเหลือแล้ว"
            : "บันทึกเช็คอินเรียบร้อย",
          { icon: needsHelp ? "🆘" : "✓" },
        );
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "เกิดข้อผิดพลาด");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardHeader>
        <div className="flex gap-2">
          {(["MORNING", "EVENING"] as const).map((t) => {
            const isMorning = t === "MORNING";
            const rec = isMorning ? existingMorning : existingEvening;
            const done = !!rec;
            const gated = t === "EVENING" && eveningGated;
            const TabIcon = isMorning ? Sunrise : Moon;
            const tint = isMorning
              ? "bg-amber-500/10 text-amber-600 dark:text-amber-300"
              : "bg-violet-500/10 text-violet-600 dark:text-violet-300";
            return (
              <button
                key={t}
                type="button"
                disabled={gated}
                onClick={() => {
                  if (gated) return;
                  setType(t);
                  setWorkLocation(null);
                  setGeo({ status: "idle" });
                }}
                className={cn(
                  "flex-1 rounded-lg border px-4 py-3 text-left transition-all",
                  type === t
                    ? "border-tint/30 bg-tint/10"
                    : "border-tint/10 bg-tint/[0.02] hover:border-tint/20",
                  gated && "cursor-not-allowed opacity-50 hover:border-tint/10",
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className={cn("flex size-7 items-center justify-center rounded-lg", tint)}>
                      <TabIcon className="size-4" />
                    </span>
                    {isMorning ? "เช้า" : "เย็น"}
                  </span>
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                      <Lock className="size-3" /> {formatTime(new Date(rec!.createdAt))}
                    </span>
                  ) : gated ? (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Lock className="size-3" /> เช็คอินเช้าก่อน
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {isMorning ? "วางแผนวันนี้" : "สรุปวันนี้"}
                </div>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent>
        {locked ? (
          <LockedView type={type} record={existing!} />
        ) : (
          <UnlockedForm
            type={type}
            workLocation={workLocation}
            setWorkLocation={chooseWorkLocation}
            geo={geo}
            onRetryLocation={requestLocation}
            mood={mood}
            setMood={setMood}
            needsHelp={needsHelp}
            setNeedsHelp={setNeedsHelp}
            onSubmit={onSubmit}
            pending={pending}
          />
        )}
      </CardContent>
    </Card>
  );
}

function LockedView({
  type,
  record,
}: {
  type: "MORNING" | "EVENING";
  record: NonNullable<ExistingCheckIn>;
}) {
  const title = type === "MORNING" ? "เช็คอินเช้า" : "เช็คอินเย็น";
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-200">
          <Lock className="size-4" /> {title}เรียบร้อยแล้ววันนี้
        </div>
        <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-300/80">
          บันทึกเมื่อ {formatTime(new Date(record.createdAt))} · กลับมาเช็คอินใหม่ได้อีกครั้ง{" "}
          {type === "MORNING" ? "เย็นนี้" : "พรุ่งนี้เช้า"}
        </div>
      </div>

      <dl className="space-y-3 rounded-lg border border-tint/5 bg-tint/[0.02] p-4 text-sm">
        {record.workLocation && (
          <div className="flex items-center gap-3">
            <dt className="w-24 shrink-0 text-xs text-muted-foreground">ที่ทำงาน</dt>
            <dd className="flex items-center gap-2">
              <WorkLocationBadge value={record.workLocation} />
              {record.lat != null && record.lng != null && (
                <CheckinMapLink lat={record.lat} lng={record.lng} />
              )}
            </dd>
          </div>
        )}
        {record.mood != null && (
          <div className="flex items-center gap-3">
            <dt className="w-24 shrink-0 text-xs text-muted-foreground">Mood</dt>
            <dd className="flex items-center gap-1.5">
              <Emoji
                name={MOODS.find((m) => m.n === record.mood)?.emoji ?? "moodNeutral"}
                size={24}
              />
              <span className="text-muted-foreground">
                {MOODS.find((m) => m.n === record.mood)?.label ?? ""}
              </span>
            </dd>
          </div>
        )}
        {record.plan && (
          <div className="flex items-start gap-3">
            <dt className="w-24 shrink-0 pt-0.5 text-xs text-muted-foreground">แผน</dt>
            <dd className="whitespace-pre-wrap text-foreground">{record.plan}</dd>
          </div>
        )}
        {record.summary && (
          <div className="flex items-start gap-3">
            <dt className="w-24 shrink-0 pt-0.5 text-xs text-muted-foreground">สรุป</dt>
            <dd className="whitespace-pre-wrap text-foreground">{record.summary}</dd>
          </div>
        )}
        {record.needsHelp && record.blockers && (
          <div className="flex items-start gap-3 rounded-md border border-amber-500/20 bg-amber-500/[0.06] p-2">
            <dt className="flex w-24 shrink-0 items-center gap-1 pt-0.5 text-xs font-semibold text-amber-600 dark:text-amber-300"><LifeBuoy className="size-3" /> ขอช่วย</dt>
            <dd className="whitespace-pre-wrap text-amber-700 dark:text-amber-100">{record.blockers}</dd>
          </div>
        )}
      </dl>

      <Button type="button" disabled className="w-full" size="lg" variant="outline">
        <Lock className="mr-2 size-4" /> ล็อคแล้ว — พรุ่งนี้ค่อยกลับมาใหม่
      </Button>
    </div>
  );
}

function UnlockedForm({
  type,
  workLocation,
  setWorkLocation,
  geo,
  onRetryLocation,
  mood,
  setMood,
  needsHelp,
  setNeedsHelp,
  onSubmit,
  pending,
}: {
  type: "MORNING" | "EVENING";
  workLocation: WorkLocation | null;
  setWorkLocation: (v: WorkLocation) => void;
  geo: GeoState;
  onRetryLocation: () => void;
  mood: number | null;
  setMood: (v: number | null) => void;
  needsHelp: boolean;
  setNeedsHelp: (v: boolean) => void;
  onSubmit: (fd: FormData) => void;
  pending: boolean;
}) {
  // onsite ต้องมีพิกัดที่อยู่ในรัศมีก่อนถึงจะกดเช็คอินได้
  const onsiteBlocked =
    workLocation === "ONSITE" &&
    !(geo.status === "ok" && geo.nearest.within);

  return (
    <form action={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>
          วันนี้ทำงานที่ไหน <span className="text-amber-600 dark:text-amber-400">*</span>
        </Label>
        <div className="grid grid-cols-2 gap-2">
          {WORK_LOCATIONS.map((w) => {
            const active = workLocation === w.value;
            const Icon = w.icon;
            return (
              <button
                key={w.value}
                type="button"
                onClick={() => setWorkLocation(w.value)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition-all",
                  active
                    ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-100"
                    : "border-tint/10 bg-tint/[0.02] text-muted-foreground hover:border-tint/20 hover:bg-tint/[0.04]",
                )}
              >
                <Icon className="size-4" />
                {w.label}
              </button>
            );
          })}
        </div>
        {workLocation === "ONSITE" && (
          <GeoStatus geo={geo} onRetry={onRetryLocation} />
        )}
      </div>

      <div className="space-y-2">
        <Label>Mood วันนี้</Label>
        <div className="grid grid-cols-5 gap-2">
          {MOODS.map((m) => {
            const active = mood === m.n;
            return (
              <button
                key={m.n}
                type="button"
                onClick={() => setMood(m.n)}
                className={cn(
                  "group flex flex-col items-center gap-1 rounded-xl border p-2 transition-all",
                  active
                    ? "border-amber-500/50 bg-amber-500/15 scale-[1.03]"
                    : "border-tint/10 bg-tint/[0.02] hover:border-tint/20 hover:bg-tint/[0.04] opacity-60 hover:opacity-100",
                )}
              >
                <Emoji name={m.emoji} size={40} />
                <span
                  className={cn(
                    "text-[10px] transition-colors",
                    active ? "text-amber-700 dark:text-amber-200" : "text-muted-foreground",
                  )}
                >
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {type === "MORNING" ? (
        <div className="space-y-1.5">
          <Label htmlFor="plan">แผนการวันนี้</Label>
          <Textarea id="plan" name="plan" rows={4} placeholder="วันนี้จะทำ..." />
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="summary">สรุปวันนี้</Label>
          <Textarea id="summary" name="summary" rows={4} placeholder="วันนี้ทำอะไรเสร็จไปบ้าง..." />
        </div>
      )}

      <div className="space-y-2 rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <Checkbox
            checked={needsHelp}
            onCheckedChange={(v) => setNeedsHelp(!!v)}
            className="mt-0.5"
          />
          <div className="flex-1">
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <LifeBuoy className="size-3.5 text-amber-600 dark:text-amber-400" />
              ต้องการความช่วยเหลือ
            </div>
            <div className="text-[11px] text-muted-foreground">
              ติ๊กเฉพาะเมื่อติดขัดจริง ๆ และอยากให้ admin/manager มาช่วย
            </div>
          </div>
        </label>
        {needsHelp && (
          <div className="pt-2">
            <Textarea
              id="blockers"
              name="blockers"
              rows={2}
              placeholder="ติดอะไรอยู่? เช่น รอข้อมูลจาก..., bug ที่แก้ไม่ออก, ไม่รู้จะเริ่มตรงไหน"
              autoFocus
              required
            />
          </div>
        )}
      </div>

      <Button
        type="submit"
        className="w-full"
        size="lg"
        disabled={pending || onsiteBlocked}
      >
        {pending
          ? "กำลังบันทึก..."
          : workLocation === "ONSITE" && geo.status === "loading"
            ? "กำลังหาตำแหน่ง..."
            : onsiteBlocked
              ? "ต้องอยู่ในพื้นที่ออฟฟิศ"
              : needsHelp
                ? "เช็คอิน + ส่งคำขอความช่วยเหลือ"
                : "เช็คอิน"}
      </Button>
      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
        <AlertTriangle className="size-3 shrink-0" /> กดเช็คอินแล้วจะล็อค แก้ไขไม่ได้ — พรุ่งนี้ค่อยกลับมาเช็คอินใหม่
      </p>
    </form>
  );
}

// กล่องแสดงสถานะ GPS ตอนเลือก ONSITE
function GeoStatus({ geo, onRetry }: { geo: GeoState; onRetry: () => void }) {
  if (geo.status === "idle" || geo.status === "loading") {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-tint/10 bg-tint/[0.02] px-3 py-2 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin text-sky-600 dark:text-sky-400" />
        กำลังขอตำแหน่ง GPS เพื่อยืนยันว่าอยู่ที่ออฟฟิศ...
      </div>
    );
  }

  if (geo.status === "error") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/[0.06] px-3 py-2 text-xs text-red-700 dark:text-red-200">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
        <div className="flex-1">
          <div>{geo.message}</div>
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 inline-flex items-center gap-1 font-medium text-red-700 dark:text-red-100 underline underline-offset-2"
          >
            <LocateFixed className="size-3" /> ลองหาตำแหน่งอีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  // status === "ok"
  const { nearest, accuracy } = geo;
  const within = nearest.within;
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs",
        within
          ? "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-700 dark:text-emerald-200"
          : "border-red-500/30 bg-red-500/[0.06] text-red-700 dark:text-red-200",
      )}
    >
      <MapPin className="mt-0.5 size-3.5 shrink-0" />
      <div className="flex-1">
        {within ? (
          <div>
            อยู่ในพื้นที่ <span className="font-semibold">{nearest.office.name}</span> · ห่าง{" "}
            {formatDistance(nearest.distance)}
          </div>
        ) : (
          <div>
            อยู่นอกพื้นที่ออฟฟิศ — ใกล้สุดคือ{" "}
            <span className="font-semibold">{nearest.office.name}</span> ห่าง{" "}
            {formatDistance(nearest.distance)} · เช็คอิน onsite ไม่ได้
          </div>
        )}
        <div className="mt-0.5 text-[11px] opacity-70">
          ความแม่นยำ ±{Math.round(accuracy)} ม.
          <button
            type="button"
            onClick={onRetry}
            className="ml-2 inline-flex items-center gap-1 underline underline-offset-2"
          >
            <LocateFixed className="size-3" /> รีเฟรชตำแหน่ง
          </button>
        </div>
      </div>
    </div>
  );
}
