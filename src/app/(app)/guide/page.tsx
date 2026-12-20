import { requireActiveUser } from "@/lib/auth-guard";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
  LayoutDashboard,
  CheckCircle2,
  ListTodo,
  CalendarDays,
  Mail,
  Target,
  FileText,
  Gauge,
  Plane,
  Megaphone,
  BookOpen,
  Trophy,
  Users,
  Building2,
  Plug,
  Sparkles,
  PartyPopper,
  Flame,
  Settings,
} from "lucide-react";

type Freq = "daily" | "weekly" | "occasional" | "admin";

const FREQ_META: Record<Freq, { label: string; tone: string }> = {
  daily: { label: "ทุกวัน", tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" },
  weekly: { label: "รายสัปดาห์", tone: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300" },
  occasional: { label: "นานๆ ครั้ง", tone: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground" },
  admin: { label: "Admin/CEO", tone: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300" },
};

function Feature({
  icon: Icon,
  title,
  href,
  freq,
  required,
  what,
  why,
  how,
}: {
  icon: React.ElementType;
  title: string;
  href?: string;
  freq: Freq;
  required: boolean;
  what: string;
  why: string;
  how: React.ReactNode;
}) {
  const content = (
    <Card className="h-full border-tint/10 bg-tint/[0.02] transition-colors hover:border-tint/20">
      <CardContent className="flex h-full flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
            <Icon className="size-4 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold">{title}</h3>
          <Badge variant="outline" className={`text-[10px] ${FREQ_META[freq].tone}`}>
            {FREQ_META[freq].label}
          </Badge>
          {required ? (
            <Badge variant="outline" className="border-red-500/30 bg-red-500/10 text-[10px] text-red-600 dark:text-red-300">
              จำเป็น
            </Badge>
          ) : (
            <Badge variant="outline" className="border-tint/10 bg-tint/5 text-[10px] text-muted-foreground">
              ไม่บังคับ
            </Badge>
          )}
        </div>
        <div className="space-y-2 text-xs text-muted-foreground">
          <div>
            <span className="text-muted-foreground">คืออะไร: </span>
            {what}
          </div>
          <div>
            <span className="text-muted-foreground">ทำไม: </span>
            {why}
          </div>
          <div>
            <span className="text-muted-foreground">วิธีใช้: </span>
            <span className="text-foreground">{how}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return href ? (
    <Link href={href} className="group">
      {content}
    </Link>
  ) : (
    content
  );
}

function Section({ title, emoji, children }: { title: string; emoji: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
        <span className="text-2xl">{emoji}</span>
        {title}
      </h2>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

export default async function GuidePage() {
  await requireActiveUser();
  return (
    <div className="mx-auto max-w-5xl space-y-12">
      <PageHeader emoji="lightBulb" title="วิธีใช้งานระบบ" description="คู่มือฉบับย่อ — ทำไม ใช้ยังไง จำเป็นแค่ไหน" />

      {/* Philosophy */}
      <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/[0.06] via-orange-500/[0.03] to-transparent">
        <CardContent className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles className="size-5 text-amber-600 dark:text-amber-300" /> หลักการคิดของระบบ
          </h2>
          <div className="mt-3 space-y-2 text-sm text-foreground">
            <p>
              <strong className="text-foreground">Morning Standup</strong> สร้างขึ้นเพื่อให้ทีมทำงาน <strong>โปร่งใส · ยืดหยุ่น · ด้วยตัวเอง</strong>
            </p>
            <ul className="ml-5 list-disc space-y-1 text-muted-foreground marker:text-muted-foreground">
              <li>เช็คอินเช้า = แทนการต้องเข้าออฟฟิศ ให้รู้ว่าวันนี้ทุกคนทำอะไร</li>
              <li>KPI + Goals = วัดผลจากงาน ไม่ใช่เวลาที่นั่ง</li>
              <li>ทุกคนเห็นข้อมูลของตัวเอง · CEO เห็นภาพรวมเพื่อ support ทีม</li>
              <li>ระบบเตือน LINE อัตโนมัติ — ไม่ต้องมาจำเอง</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Daily */}
      <Section title="ใช้ทุกวัน" emoji="⚡">
        <Feature
          icon={LayoutDashboard}
          title="หน้าแรก (Dashboard)"
          href="/dashboard"
          freq="daily"
          required={true}
          what="ศูนย์รวมสถานะวันนี้ + สัปดาห์นี้"
          why="เห็น context ทุกอย่างในหน้าเดียว — ประกาศใหม่, งานที่โฟกัส, ปฏิทิน, เป้าหมาย"
          how="เปิดเข้ามาทุกเช้า — ถ้ายังไม่เช็คอินจะเห็น nudge แถบสีเหลือง"
        />
        <Feature
          icon={CheckCircle2}
          title="เช็คอินเช้า"
          href="/checkin"
          freq="daily"
          required={true}
          what="รายงานสั้นๆ ว่าวันนี้วางแผนทำอะไร + mood"
          why="ทีมเห็นกัน · ระบบนับเป็น Attendance KPI · ไม่เช็ค = ขาดงาน (ยกเว้นเสาร์-อาทิตย์/หยุด/ลา)"
          how="เลือก mood 1-5 · เขียนแผน 1-2 บรรทัด · กด submit ก่อนเที่ยง"
        />
        <Feature
          icon={ListTodo}
          title="งานของฉัน"
          href="/tasks"
          freq="daily"
          required={true}
          what="รายการงานที่รับผิดชอบ"
          why="เก็บ timestamp (สร้าง/เริ่ม/เสร็จ) → ใช้คำนวณ cycle time + throughput KPI"
          how="คลิก ▶ เริ่ม · ✓ เสร็จ · กำหนด due date ให้งานสำคัญ (on-time rate)"
        />
        <Feature
          icon={CalendarDays}
          title="ปฏิทิน"
          href="/calendar"
          freq="daily"
          required={false}
          what="ปฏิทินรวม: Google Calendar + วันหยุดบริษัท + วันลา + เป้าหมาย + งาน due"
          why="เห็นภาพรวมเวลาในเดือน — วางแผนพักผ่อนและ deadline ได้ดี"
          how="เดือน/รายการ · คลิกวันไหนก็ได้เพื่อดูรายละเอียด · สร้าง event ลง Google Calendar ได้"
        />
      </Section>

      {/* Frequent */}
      <Section title="ใช้บ่อย" emoji="📥">
        <Feature
          icon={Mail}
          title="Inbox"
          href="/inbox"
          freq="daily"
          required={false}
          what="แจ้งเตือนทุกอย่างในระบบ — งานถูกมอบหมาย, ประกาศ, kudos, อนุมัติ"
          why="ไม่พลาดเรื่องที่เกี่ยวข้องกับตัวเอง"
          how="เช็ควันละครั้ง · กดอ่านแล้วจะหายไป"
        />
        <Feature
          icon={Target}
          title="เป้าหมาย (Goals)"
          href="/dashboard"
          freq="weekly"
          required={true}
          what="ตั้งเป้ารายสัปดาห์ / เดือน / ไตรมาส พร้อมรายละเอียด + progress 0-100%"
          why="Goals hit rate = KPI · เห็นภาพรวม performance ของตัวเอง"
          how="ตั้งเป้า 3-5 ข้อต่อสัปดาห์ · อัพเดท progress เมื่อทำสำเร็จ"
        />
      </Section>

      {/* Weekly */}
      <Section title="รายสัปดาห์" emoji="📝">
        <Feature
          icon={FileText}
          title="Weekly Report"
          href="/dashboard"
          freq="weekly"
          required={true}
          what="สรุปสัปดาห์ — Highlights + Blockers"
          why="ทีม+CEO รู้ว่าคุณทำอะไรได้/ติดอะไร · เป็น input ของ performance review"
          how="ส่งทุกวันศุกร์ก่อน 16:00 · LINE เตือนอัตโนมัติถ้ายังไม่ส่ง"
        />
        <Feature
          icon={Gauge}
          title="ผลงานของฉัน"
          href="/me"
          freq="weekly"
          required={false}
          what="KPI Scorecard + AI Coach + Activity Timeline + ประวัติเป้าหมาย"
          why="รู้ว่าตัวเองอยู่ตรงไหน · มีโอกาสผ่าน KPI เท่าไหร่ · ต้องทำอะไรเพิ่ม"
          how="เปิดทุกวันจันทร์/ศุกร์ดูว่าควรเน้นอะไร · สลับ window สัปดาห์/เดือน/90วัน"
        />
      </Section>

      {/* Occasional */}
      <Section title="นานๆ ครั้ง" emoji="🌴">
        <Feature
          icon={Plane}
          title="ขอลา"
          href="/leave"
          freq="occasional"
          required={false}
          what="ส่งคำขอลา (พักผ่อน/ป่วย/กิจ)"
          why="Unlimited Leave — ไม่มีโควต้า แต่ต้องแจ้งล่วงหน้าและไม่กระทบงาน"
          how="เลือกประเภท · วันเริ่ม-สิ้นสุด · เหตุผล (บังคับ) · รอ admin อนุมัติ"
        />
        <Feature
          icon={Megaphone}
          title="บริษัท (Company)"
          href="/company"
          freq="occasional"
          required={false}
          what="เป้าหมายบริษัท + ประกาศจาก CEO"
          why="รู้ว่าบริษัทกำลังทำอะไร/จะทำอะไรต่อ · ไม่หลงทิศทาง"
          how="อ่านเมื่อมี notification หรือประกาศใหม่"
        />
        <Feature
          icon={BookOpen}
          title="Handbook"
          href="/handbook"
          freq="occasional"
          required={false}
          what="คู่มือบริษัท — สวัสดิการ · วิธีการทำงาน · การสื่อสาร"
          why="ค้นหาคำตอบเรื่องนโยบายแทนถามหัวหน้าทุกครั้ง"
          how="ใช้ sidebar ด้านซ้ายเลือกหัวข้อ · อ่านเมื่อสงสัย"
        />
      </Section>

      {/* Automations */}
      <Section title="ระบบแจ้งเตือนอัตโนมัติ" emoji="🔔">
        <Feature
          icon={Flame}
          title="Morning Digest"
          freq="daily"
          required={false}
          what="LINE ส่งสรุปงานวันนี้ทุกเช้า 08:00"
          why="เริ่มวันได้ทันที — รู้ว่างานไหนใกล้ due"
          how="ต้อง link LINE ใน /settings · ส่งให้เฉพาะผู้ active + approved"
        />
        <Feature
          icon={FileText}
          title="Weekly Report Reminder"
          freq="weekly"
          required={false}
          what="LINE เตือนวันศุกร์ 16:00 ถ้ายังไม่ส่ง Weekly Report"
          why="กันลืม deadline"
          how="อัตโนมัติ · หยุดเมื่อส่งแล้ว"
        />
        <Feature
          icon={Target}
          title="Goal Deadline Reminder"
          freq="occasional"
          required={false}
          what="LINE เตือนเมื่อเป้าหมายใกล้หมดเวลา 2 วัน แต่ progress ยังไม่ถึง 100%"
          why="กันเป้าหลุด"
          how="อัตโนมัติ · หยุดเมื่อ achieve"
        />
        <Feature
          icon={PartyPopper}
          title="Birthday + Anniversary"
          freq="occasional"
          required={false}
          what="แจ้งทีมก่อนวันเกิดเพื่อน 2 วัน · แจ้งตัวเองก่อนครบรอบงาน 7 วัน"
          why="ไม่ลืมวันสำคัญ · culture ดีในทีม"
          how="อัตโนมัติ · ต้องกรอกวันเกิด + startDate ใน /settings"
        />
      </Section>

      {/* CEO/Admin */}
      <Section title="สำหรับ CEO / ADMIN" emoji="👑">
        <Feature
          icon={Trophy}
          title="Leaderboard"
          href="/ceo/leaderboard"
          freq="admin"
          required={false}
          what="ตาราง KPI ทุกคนในทีม · เปรียบเทียบ · เรียงลำดับได้"
          why="เห็นใครเสี่ยง · ใครเด่น · ภาพรวมทีมในที่เดียว"
          how="สลับ window สัปดาห์/เดือน/90d · คลิกชื่อไปหน้า person detail"
        />
        <Feature
          icon={Users}
          title="หน้า Person Detail"
          freq="admin"
          required={false}
          what="KPI แบบละเอียด · AI Coach · Timeline · Weekly Reports · 1-on-1 Notes"
          why="ใช้ review performance · บันทึกการคุย 1-on-1 · ตั้ง target รายคน"
          how="เข้าจาก Leaderboard หรือ /admin/people → เลือกคน"
        />
        <Feature
          icon={Building2}
          title="จัดการบริษัท"
          href="/admin/company"
          freq="admin"
          required={false}
          what="ประกาศ · เป้าบริษัท · ตำแหน่ง/แผนก · วันหยุด · KPI Defaults"
          why="ตั้งค่าองค์กรระดับสูง — admin เท่านั้น"
          how="เรียงจากบ่อย → นานๆ ครั้ง · scroll down ดูทีละ section"
        />
        <Feature
          icon={Plug}
          title="Integrations"
          href="/admin/integrations"
          freq="admin"
          required={false}
          what="เชื่อม LINE bot · Google Workspace"
          why="ให้ระบบคุยกับเครื่องมือภายนอกได้"
          how="ตั้ง API keys และ webhook URLs · ตั้งครั้งเดียว"
        />
      </Section>

      {/* Settings */}
      <Section title="ตั้งค่าส่วนตัว" emoji="⚙️">
        <Feature
          icon={Settings}
          title="โปรไฟล์ + LINE"
          href="/settings"
          freq="occasional"
          required={true}
          what="ข้อมูลส่วนตัว · ผูก LINE account"
          why="LINE = รับแจ้งเตือน · วันเกิด/startDate = feature birthday"
          how="ทำครั้งเดียวตอน onboard · อัพเดทเมื่อเปลี่ยน"
        />
      </Section>

      {/* Philosophy FAQ */}
      <Card className="border-tint/10 bg-tint/[0.02]">
        <CardContent className="space-y-4 p-6">
          <h2 className="text-lg font-semibold">❓ คำถามที่พบบ่อย</h2>
          <div className="space-y-3 text-sm">
            <div>
              <div className="font-semibold text-foreground">ถ้าไม่เช็คอินจะเป็นอะไรไหม?</div>
              <p className="text-muted-foreground">Attendance KPI ตก · ทีมไม่รู้ว่าคุณทำอะไร — แต่ไม่ได้หักเงิน แค่เป็น signal ให้คุยกับ manager</p>
            </div>
            <div>
              <div className="font-semibold text-foreground">Weekly Report ต้องยาวแค่ไหน?</div>
              <p className="text-muted-foreground">ไม่ต้องยาว — 3-5 bullet ต่อหัวข้อ · quality over quantity · เขียนเพื่อตัวเองในอนาคตอ่านได้</p>
            </div>
            <div>
              <div className="font-semibold text-foreground">ลาไม่จำกัดจริงหรือ?</div>
              <p className="text-muted-foreground">จริง · แต่ต้อง (1) แจ้งล่วงหน้า (2) ไม่กระทบงาน (3) ทีมรับรู้ — ลาบ่อยเกินจน KPI ตกจะมี signal ให้คุย</p>
            </div>
            <div>
              <div className="font-semibold text-foreground">KPI Target ตั้งจากไหน?</div>
              <p className="text-muted-foreground">Default มาจาก /admin/company → KPI Defaults (ตั้งครั้งเดียวให้ทุกคน) · CEO override รายคนได้จาก /ceo/people/[id]</p>
            </div>
            <div>
              <div className="font-semibold text-foreground">AI Coach คำแนะนำแม่นไหม?</div>
              <p className="text-muted-foreground">ใช้ Claude Haiku อ่าน KPI ของคุณแล้วให้ feedback — ใช้เป็น input ไม่ใช่คำสั่ง · cached รายสัปดาห์</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-tint/10 bg-tint/[0.02]">
        <CardContent className="p-6 text-center">
          <Sparkles className="mx-auto size-8 text-amber-600 dark:text-amber-300" />
          <p className="mt-3 text-sm text-muted-foreground">
            ทุก feature ออกแบบให้ใช้ <strong>น้อยที่สุดที่ได้ผลมากที่สุด</strong>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            ถ้าสงสัย/ติดขัด ติดต่อ admin ได้ใน LINE กลุ่ม
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
