import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { RulesAcceptForm } from "@/components/auth/rules-accept-form";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sun,
  Moon,
  Target,
  FileText,
  Plane,
  MessageSquare,
  Lock,
  ScrollText,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { rulesAcceptedAt: true, name: true },
  });
  if (!me) redirect("/login");

  // Allow viewing again after acceptance: ?view=1 query param keeps page visible
  // (no redirect) so users can re-read the rules from the sidebar link.

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10">
          <ScrollText className="size-7 text-amber-600 dark:text-amber-300" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">
          ระเบียบการใช้งานระบบ Morning
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          กรุณาอ่าน + กดยินยอมก่อนเริ่มใช้งาน
          {me.name ? ` · สวัสดีคุณ ${me.name}` : ""}
        </p>
      </div>

      <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
        <CardContent className="space-y-5 p-6">
          <RuleSection
            icon={Sun}
            tone="amber"
            title="เช็คอินเช้า · ทุกวันทำการ"
            items={[
              "ก่อนเริ่มทำงาน วางแผนสิ่งที่จะทำในวันนี้",
              "เลือก Mood ของวัน เพื่อให้หัวหน้าทราบสถานะ",
              "ติ๊ก 'ต้องการความช่วยเหลือ' ถ้าติดขัดและต้องการ support",
              "1 ครั้ง/วัน — บันทึกแล้วล็อค แก้ไขไม่ได้",
            ]}
          />

          <RuleSection
            icon={Moon}
            tone="sky"
            title="เช็คอินเย็น · ทุกวันทำการ"
            items={[
              "ก่อนเลิกงาน สรุปสิ่งที่ทำเสร็จในวันนี้",
              "ระบุ blocker ถ้ามี เพื่อ admin ช่วยแก้ปัญหา",
              "1 ครั้ง/วัน — บันทึกแล้วล็อค",
            ]}
          />

          <RuleSection
            icon={Target}
            tone="violet"
            title="ตั้งเป้าหมายรายสัปดาห์ · ทุกวันจันทร์"
            items={[
              "ตั้งเป้า 1-5 อย่างที่จะทำให้สำเร็จในสัปดาห์นี้",
              "อัปเดต progress (0%, 25%, 50%, 75%, 100%) อย่างน้อยทุก 2 วัน",
              "ชื่อเป้าหมายล็อคหลังสร้าง — ใช้ comments แทนถ้าต้องอัปเดต",
            ]}
          />

          <RuleSection
            icon={Target}
            tone="emerald"
            title="ตั้งเป้าหมายรายเดือน · ต้นเดือน"
            items={[
              "ตั้งเป้าหมายใหญ่ที่ครอบคลุม priority ของเดือน",
              "Track progress ผ่านการ comment + อัปเดต %",
            ]}
          />

          <RuleSection
            icon={FileText}
            tone="sky"
            title="Weekly Report · ทุกวันศุกร์"
            items={[
              "กรอก Highlights — สิ่งที่ทำสำเร็จสัปดาห์นี้",
              "กรอก Blockers — ปัญหาที่ติดต้องการช่วย (ถ้ามี)",
              "อัปเดตได้จนกว่าจะถึงวันจันทร์",
            ]}
          />

          <RuleSection
            icon={Plane}
            tone="rose"
            title="ขอลา · แจ้งล่วงหน้า"
            items={[
              "ลาพักผ่อน/ลากิจ: แจ้งล่วงหน้าอย่างน้อย 3 วัน",
              "ลาป่วย: แจ้งภายในวันนั้นพร้อมเหตุผล",
              "รออนุมัติจาก admin ก่อนถือว่าสมบูรณ์",
            ]}
          />

          <RuleSection
            icon={MessageSquare}
            tone="violet"
            title="ตอบสนองต่อ comments + notifications"
            items={[
              "ตอบ comments บน task / goal ภายใน 1 วันทำการ",
              "Mention (@ชื่อ) จะส่ง LINE notification ทันที",
            ]}
          />

          <RuleSection
            icon={Lock}
            tone="amber"
            title="ความเป็นส่วนตัว"
            items={[
              "ข้อมูลที่เขียนทั้งหมดอาจถูกใช้ในการประเมินผลงาน",
              "Admin/CEO เข้าถึงข้อมูลของพนักงานทุกคนได้",
            ]}
          />

          <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.06] p-4 text-sm text-amber-700 dark:text-amber-100">
            <p className="font-semibold">⚠️ หากไม่ปฏิบัติตาม</p>
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-200/80">
              admin จะได้รับการแจ้งเตือนผ่าน /ceo/checkins และอาจมีการพูดคุยเพื่อทำความเข้าใจ
            </p>
          </div>

          {me.rulesAcceptedAt ? (
            <AlreadyAccepted at={me.rulesAcceptedAt} />
          ) : (
            <RulesAcceptForm />
          )}
        </CardContent>
      </Card>

      <p className="text-center text-[11px] text-muted-foreground">
        Morning Standup by Codelabs Tech · v1.0
      </p>
    </div>
  );
}

function AlreadyAccepted({ at }: { at: Date }) {
  const formatted = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(at);
  return (
    <div className="space-y-3 border-t border-tint/10 pt-4">
      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.06] p-4 text-sm">
        <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-200">
          ✓ คุณได้ยินยอมระเบียบแล้ว
        </div>
        <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-300/80">
          เมื่อ {formatted}
        </p>
      </div>
      <a
        href="/dashboard"
        className="inline-flex w-full items-center justify-center rounded-md border border-tint/10 bg-tint/5 py-2.5 text-sm transition hover:bg-tint/10"
      >
        กลับไปหน้าแรก
      </a>
    </div>
  );
}

function RuleSection({
  icon: Icon,
  tone,
  title,
  items,
}: {
  icon: React.ElementType;
  tone: "amber" | "sky" | "violet" | "emerald" | "rose";
  title: string;
  items: string[];
}) {
  const toneMap = {
    amber: { ring: "border-amber-500/30 bg-amber-500/10", text: "text-amber-600 dark:text-amber-300" },
    sky: { ring: "border-sky-500/30 bg-sky-500/10", text: "text-sky-600 dark:text-sky-300" },
    violet: { ring: "border-violet-500/30 bg-violet-500/10", text: "text-violet-600 dark:text-violet-300" },
    emerald: { ring: "border-emerald-500/30 bg-emerald-500/10", text: "text-emerald-600 dark:text-emerald-300" },
    rose: { ring: "border-rose-500/30 bg-rose-500/10", text: "text-rose-600 dark:text-rose-300" },
  };
  const t = toneMap[tone];
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <span
          className={`flex size-7 items-center justify-center rounded-lg border ${t.ring}`}
        >
          <Icon className={`size-3.5 ${t.text}`} />
        </span>
        {title}
      </h3>
      <ul className="ml-9 list-disc space-y-1 text-xs text-muted-foreground">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
