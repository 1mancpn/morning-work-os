import Link from "next/link";
import { APP_HOST, ALLOWED_EMAIL_DOMAIN } from "@/lib/site-config";
import {
  ArrowRight,
  Sparkles,
  MapPin,
  ListTodo,
  Kanban,
  Target,
  CalendarDays,
  Plane,
  Users,
  Bell,
  TrendingUp,
  Trophy,
  FileText,
  Megaphone,
  BriefcaseBusiness,
  GraduationCap,
  BookOpen,
  Building2,
  UserCog,
  ClipboardCheck,
  Share2,
  Smartphone,
  Mail,
  Brain,
  ShieldCheck,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollReveal } from "./landing-reveal";

export const metadata = {
  title: "Morning · Work-OS สำหรับทีม โดย Codelabs Tech",
  description:
    "ระบบจัดการคนและงานครบวงจรของทีม — เช็คอินประจำวัน งาน โปรเจกต์ KPI คอนเทนต์ รับสมัครงาน และนักศึกษาฝึกงาน รวมในที่เดียว สรุปด้วย AI แจ้งเตือนผ่าน LINE",
};

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* ambient background: dots + drifting aurora blobs + film grain */}
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-60" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[760px] overflow-hidden">
        <div className="landing-aurora landing-glow absolute left-1/2 top-[-180px] h-[520px] w-[820px] rounded-full bg-[radial-gradient(ellipse_at_center,_#f59e0b55_0%,_#fb718533_38%,_transparent_70%)] blur-3xl" />
        <div className="landing-aurora absolute left-[30%] top-[-80px] h-[420px] w-[620px] rounded-full bg-[radial-gradient(ellipse_at_center,_#a78bfa44_0%,_transparent_70%)] blur-3xl [animation-delay:-7s]" />
        <div className="landing-aurora absolute left-[72%] top-[40px] h-[380px] w-[560px] rounded-full bg-[radial-gradient(ellipse_at_center,_#38bdf83a_0%,_transparent_70%)] blur-3xl [animation-delay:-14s]" />
      </div>
      <div className="landing-grain pointer-events-none absolute inset-0 opacity-[0.035] mix-blend-overlay" />

      <Header />

      <main className="relative">
        {/* Hero */}
        <section className="mx-auto flex max-w-6xl flex-col items-center px-6 pt-28 pb-20 text-center">
          <div className="landing-reveal landing-float mb-6 inline-flex items-center gap-2 rounded-full border border-tint/10 bg-tint/5 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur">
            <Sparkles className="size-3.5" />
            Work-OS ของทีม โดย Codelabs Tech
          </div>

          <h1 className="landing-reveal landing-reveal-d1 text-balance text-5xl font-bold tracking-tight sm:text-6xl md:text-7xl">
            จัดการคนและงาน
            <br />
            <span className="landing-cycle-gradient">ในที่เดียว</span>
          </h1>

          <p className="landing-reveal landing-reveal-d2 mt-6 max-w-2xl text-balance text-lg text-muted-foreground">
            ตั้งแต่เช็คอินตอนเช้า งานประจำวัน โปรเจกต์ลูกค้า KPI ทั้งทีม
            ไปจนถึงคอนเทนต์ รับสมัครงาน และนักศึกษาฝึกงาน —
            รวมทุกอย่างไว้ในระบบเดียว สรุปด้วย AI และแจ้งเตือนตรงถึง LINE
          </p>

          <div className="landing-reveal landing-reveal-d3 mt-10 flex flex-wrap items-center justify-center gap-3">
            <Link href="/login">
              <Button size="lg" className="group gap-2">
                เข้าสู่ระบบด้วย Google
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
            </Link>
            <Link href="#features">
              <Button
                size="lg"
                variant="outline"
                className="border-tint/15 bg-tint/5 hover:bg-tint/10"
              >
                ดูทุกฟีเจอร์
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="landing-reveal landing-reveal-d4 mt-20 grid w-full grid-cols-2 gap-4 rounded-2xl border border-tint/10 bg-tint/[0.02] p-8 sm:grid-cols-4">
            <Stat value="20+" label="โมดูลในระบบ" />
            <Stat value="5" label="บทบาทผู้ใช้" />
            <Stat value="4" label="ช่องทางแจ้งเตือน" />
            <Stat value="100%" label="ภาษาไทย" />
          </div>
        </section>

        {/* Marquee strip — everything in one place */}
        <div
          className="relative w-full overflow-hidden border-y border-tint/10 bg-tint/[0.02] py-4 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
          data-reveal
        >
          <div className="landing-marquee flex w-max gap-3">
            {[...marqueeItems, ...marqueeItems].map((label, i) => (
              <span
                key={i}
                className="inline-flex shrink-0 items-center rounded-full border border-tint/10 bg-tint/5 px-4 py-1.5 text-sm text-muted-foreground"
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        {/* Core features */}
        <Section
          id="features"
          eyebrow="ใช้งานทุกวัน"
          title="สิ่งที่ทีมทำในแต่ละวัน"
          subtitle="ทุกคนในทีมเริ่มและจบวันที่นี่ — บันทึกการทำงาน จัดการงานของตัวเอง และเห็นภาพรวมของทั้งทีม"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {coreFeatures.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </Section>

        {/* Daily flow */}
        <Section
          id="flow"
          eyebrow="ในจังหวะวันทำงาน"
          title="ออกแบบตามจังหวะจริงของทีม"
          subtitle="Morning อยู่กับทีมตั้งแต่เปิดคอมตอนเช้าจนปิดงานตอนเย็น และสรุปภาพรวมให้ทุกสัปดาห์"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {dailyFlow.map((f, i) => (
              <FlowCard key={f.title} index={i + 1} {...f} />
            ))}
          </div>
        </Section>

        {/* By role */}
        <Section
          eyebrow="ออกแบบมาเพื่อทุกบทบาท"
          title="แต่ละคนเห็นสิ่งที่ตัวเองต้องใช้"
          subtitle="ระบบแยกสิทธิ์ตามหน้าที่ตั้งแต่ระดับเมนู — พนักงาน หัวหน้าทีม CEO แอดมิน และเมนเทอร์ เห็นเครื่องมือที่เกี่ยวกับงานของตัวเองเท่านั้น"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {roles.map((r) => (
              <RoleCard key={r.title} {...r} />
            ))}
          </div>
        </Section>

        {/* Project delivery highlight */}
        <Section
          eyebrow="ส่งงานลูกค้า"
          title="โปรเจกต์ ตั้งแต่วางแผนถึงส่งมอบ"
          subtitle="จัดการงานเป็นรายโปรเจกต์ พร้อมสิทธิ์การเข้าถึงแบบละเอียด และลิงก์ให้ลูกค้าดูสถานะได้โดยไม่ต้องล็อกอิน"
        >
          <div className="grid gap-4 md:grid-cols-3">
            {projectFeatures.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </Section>

        {/* AI */}
        <Section
          eyebrow="ขับเคลื่อนด้วย AI"
          title="ให้ Claude ช่วยจัดระเบียบงานให้"
          subtitle="AI ทำงานเบื้องหลังทุกเช้า เพื่อให้ทุกคนรู้ว่าวันนี้ต้องโฟกัสอะไรก่อน"
        >
          <div className="grid gap-4 md:grid-cols-2">
            {aiFeatures.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </Section>

        {/* More modules */}
        <Section
          eyebrow="มากกว่าแค่จัดการงาน"
          title="โมดูลครบทั้งองค์กร"
          subtitle="ไม่ใช่แค่ HR หรือแค่ task tracker — แต่เป็นศูนย์กลางของทุกงานในบริษัท"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </Section>

        {/* Integrations */}
        <Section
          id="integrations"
          eyebrow="เชื่อมต่อกับเครื่องมือที่ใช้อยู่"
          title="ทำงานร่วมกับ Google และ LINE"
          subtitle="ไม่ต้องเปลี่ยนเครื่องมือเดิม — Morning เชื่อมเข้ากับสิ่งที่ทีมใช้ทุกวันอยู่แล้ว"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {integrations.map((f) => (
              <FeatureCard key={f.title} {...f} compact />
            ))}
          </div>
        </Section>

        {/* FAQ */}
        <Section
          id="faq"
          eyebrow="คำถามที่พบบ่อย"
          title="สงสัยอะไรเพิ่มเติม?"
          subtitle="เรื่องที่ทีมมักถามก่อนเริ่มใช้งาน Morning"
        >
          <div className="mx-auto max-w-2xl divide-y divide-tint/10 overflow-hidden rounded-xl border border-tint/10 bg-tint/[0.02]">
            {faqs.map((f) => (
              <details key={f.q} className="group px-6 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground">
                  {f.q}
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-6 pb-28" data-reveal>
          <div className="relative overflow-hidden rounded-3xl border border-tint/10 bg-gradient-to-b from-tint/[0.06] to-transparent p-12 text-center">
            <div className="pointer-events-none absolute inset-0 bg-dots opacity-50" />
            <div className="landing-aurora landing-glow pointer-events-none absolute left-1/2 top-[-160px] h-[360px] w-[640px] rounded-full bg-[radial-gradient(ellipse_at_center,_#f59e0b44_0%,_#fb718522_40%,_transparent_70%)] blur-3xl" />
            <div className="relative">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                เริ่มต้นเช้าวันใหม่อย่างมีจุดหมาย
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
                ล็อกอินด้วยบัญชี Google ของบริษัท (@{ALLOWED_EMAIL_DOMAIN}) เพื่อเข้าใช้งาน
              </p>
              <div className="mt-8 flex justify-center">
                <Link href="/login">
                  <Button size="lg" className="group gap-2">
                    เข้าสู่ระบบ
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative border-t border-tint/5 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 text-sm text-muted-foreground sm:flex-row">
          <span className="flex items-center gap-2">
            <img src="/logo-sun.png" alt="" className="size-5" />© {new Date().getFullYear()} Codelabs Tech
          </span>
          <span className="font-mono text-xs">{APP_HOST}</span>
        </div>
      </footer>

      <ScrollReveal />
    </div>
  );
}

/* ---------- layout helpers ---------- */

function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-tint/5 bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <img src="/logo-sun.png" alt="" className="size-8" />
          <span className="font-semibold tracking-tight">Morning</span>
        </Link>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#features" className="transition hover:text-foreground">ฟีเจอร์</a>
          <a href="#flow" className="transition hover:text-foreground">การใช้งาน</a>
          <a href="#integrations" className="transition hover:text-foreground">การเชื่อมต่อ</a>
          <a href="#faq" className="transition hover:text-foreground">คำถาม</a>
        </nav>
        <Link href="/login">
          <Button
            variant="outline"
            size="sm"
            className="border-tint/15 bg-tint/5 hover:bg-tint/10"
          >
            เข้าสู่ระบบ
          </Button>
        </Link>
      </div>
    </header>
  );
}

function Section({
  id,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-20 px-6 py-16">
      <div className="mx-auto mb-12 max-w-2xl text-center" data-reveal>
        <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {eyebrow}
        </div>
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        <p className="mt-4 text-balance text-muted-foreground">{subtitle}</p>
      </div>
      <div data-reveal data-reveal-delay="120ms">
        {children}
      </div>
    </section>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
  compact,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  compact?: boolean;
}) {
  return (
    <div className="group relative overflow-hidden rounded-xl border border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent p-6 transition-all hover:border-tint/20 hover:bg-tint/[0.06]">
      <div className="mb-4 inline-flex size-10 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
        <Icon className="size-5 text-muted-foreground transition-colors group-hover:text-foreground" />
      </div>
      <h3 className="mb-2 font-semibold text-foreground">{title}</h3>
      {!compact && (
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      )}
      {compact && (
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

function FlowCard({
  icon: Icon,
  title,
  description,
  index,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  index: number;
}) {
  return (
    <div className="relative rounded-xl border border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="font-mono text-xs text-muted-foreground">0{index}</span>
        <div className="inline-flex size-10 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
          <Icon className="size-5 text-muted-foreground" />
        </div>
      </div>
      <h3 className="mb-2 font-semibold text-foreground">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

function RoleCard({
  icon: Icon,
  title,
  items,
}: {
  icon: React.ElementType;
  title: string;
  items: string[];
}) {
  return (
    <div className="rounded-xl border border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent p-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="inline-flex size-10 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
          <Icon className="size-5 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-foreground">{title}</h3>
      </div>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it} className="flex items-start gap-2 text-sm text-muted-foreground">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-tint/30" />
            {it}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="text-center">
      <div className="bg-gradient-to-b from-foreground to-muted-foreground bg-clip-text text-4xl font-bold text-transparent">
        {value}
      </div>
      <div className="mt-1 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

/* ---------- content ---------- */

const marqueeItems = [
  "เช็คอินเช้า–เย็น",
  "งานของฉัน",
  "บอร์ดโปรเจกต์",
  "บันทึกการประชุม",
  "เป้าหมาย & KPI",
  "รายงานสัปดาห์",
  "ปฏิทินรวม",
  "ลางาน & โอที",
  "คอนเทนต์ & FB",
  "รับสมัครงาน",
  "นักศึกษาฝึกงาน",
  "คู่มือพนักงาน",
  "ข้อมูลบริษัท",
  "จัดอันดับ KPI",
  "แจ้งเตือน LINE",
  "สรุปด้วย AI",
];

const coreFeatures = [
  {
    icon: MapPin,
    title: "เช็คอินเช้า–เย็น",
    description:
      "บันทึกแผนงานและอารมณ์ตอนเช้า สรุปผลตอนเย็น พร้อมเลือกทำงานออฟฟิศหรือ WFH และตรวจพิกัด GPS ตามเขตที่กำหนด",
  },
  {
    icon: ListTodo,
    title: "งานของฉัน",
    description:
      "สร้าง มอบหมาย และติดตามงานพร้อมสถานะ กำหนดส่ง ไฟล์แนบ และคอมเมนต์ เรียงความสำคัญให้อัตโนมัติ",
  },
  {
    icon: Target,
    title: "เป้าหมายและรายงานประจำสัปดาห์",
    description:
      "ตั้งเป้ารายสัปดาห์/รายเดือน อัปเดตความคืบหน้า และส่งรายงานไฮไลต์–อุปสรรคทุกศุกร์ ป้อนเข้าสู่การประเมินผล",
  },
  {
    icon: CalendarDays,
    title: "ปฏิทินรวมทุกอย่าง",
    description:
      "รวมอีเวนต์ Google Calendar วันหยุดบริษัท วันลา กำหนดส่งงานและเป้าหมาย ไว้ในมุมมองเดียว",
  },
  {
    icon: Plane,
    title: "ลางานและทำโอที",
    description:
      "ยื่นลาพักร้อน/ลาป่วย/ลากิจ และขอโอที ผ่านเวิร์กโฟลว์อนุมัติ พร้อมแจ้งเตือนผลถึงผู้ยื่น",
  },
  {
    icon: Activity,
    title: "ผลงานของฉัน",
    description:
      "สกอร์การ์ด KPI ส่วนตัว — ส่งงานตรงเวลา รอบเวลาทำงาน เป้าที่ทำได้ และอัตราการเช็คอิน ดูย้อนหลังได้",
  },
];

const roles = [
  {
    icon: Users,
    title: "พนักงาน",
    items: [
      "เช็คอินเช้า–เย็น และดูสรุปงานประจำวัน",
      "จัดการงาน เป้าหมาย และรายงานสัปดาห์",
      "ยื่นลา ดูปฏิทินทีม และค้นคู่มือพนักงาน",
      "กล่องแจ้งเตือนในแอปรวมทุกเรื่อง",
    ],
  },
  {
    icon: Kanban,
    title: "หัวหน้าทีม / PM",
    items: [
      "บอร์ดโปรเจกต์แบบ Kanban / List / ปฏิทิน",
      "บันทึกการประชุม พร้อมลิงก์ให้ลูกค้าดู",
      "กำหนดสิทธิ์การเข้าถึงรายโปรเจกต์",
      "ติดตามสถานะ UAT และการ Go-live",
    ],
  },
  {
    icon: TrendingUp,
    title: "CEO",
    items: [
      "แดชบอร์ดภาพรวมองค์กรรายวัน",
      "ตารางจัดอันดับ KPI ทั้งทีม",
      "เจาะดูผลงานรายคน พร้อมโน้ต 1-on-1",
      "ติดตามเป้าหมายบริษัทที่เสี่ยงพลาด",
    ],
  },
  {
    icon: UserCog,
    title: "แอดมิน / HR",
    items: [
      "อนุมัติพนักงานใหม่และจัดการบทบาท",
      "ตั้งค่าตำแหน่ง แผนก วันหยุด และ KPI",
      "ประกาศข่าว และอนุมัติการลา/โอที",
      "จัดการทีม โปรเจกต์ และการเชื่อมต่อ",
    ],
  },
  {
    icon: GraduationCap,
    title: "เมนเทอร์",
    items: [
      "ดูนักศึกษาฝึกงานที่ดูแลและความคืบหน้าชั่วโมง",
      "ตรวจและอนุมัติบันทึกประจำวัน (logbook)",
      "ให้ฟีดแบ็กและคอมเมนต์รายคน",
    ],
  },
  {
    icon: ClipboardCheck,
    title: "ผู้ดูแลโครงการฝึกงาน",
    items: [
      "ภาพรวมนักศึกษาฝึกงานรายคนและรายรุ่น",
      "อนุมัติใบสมัครและจัดเข้ารุ่น (cohort)",
      "คิวตรวจ logbook และสรุปชั่วโมง",
    ],
  },
];

const projectFeatures = [
  {
    icon: Kanban,
    title: "บอร์ดหลายมุมมอง",
    description:
      "ดูงานแบบ Kanban ลากเปลี่ยนสถานะ มุมมองลิสต์เรียงตามความสำคัญ หรือปฏิทินกำหนดส่ง พร้อมคอลัมน์ที่ปรับเองได้ต่อโปรเจกต์",
  },
  {
    icon: FileText,
    title: "บันทึกการประชุม",
    description:
      "เก็บวาระ ผู้เข้าร่วม สรุป และงานติดตามต่อ ผูกกับงานในโปรเจกต์ รองรับทั้งประชุมออนไลน์และออนไซต์",
  },
  {
    icon: Share2,
    title: "ลิงก์ให้ลูกค้าดู",
    description:
      "สร้างลิงก์สาธารณะให้ลูกค้าดูสถานะงาน บันทึกประชุม และผลรีวิวได้โดยไม่ต้องล็อกอิน เพิกถอนได้ทุกเมื่อ",
  },
];

const aiFeatures = [
  {
    icon: Brain,
    title: "สรุปงานประจำวันด้วย AI",
    description:
      "Claude สรุปงานวันนี้ กำหนดส่งที่ใกล้ถึง เป้าหมายสำคัญ และงานที่ติดขัด ส่งเข้า LINE ทุกเช้าแบบเฉพาะบุคคล",
  },
  {
    icon: Sparkles,
    title: "จัดลำดับงานอัตโนมัติ",
    description:
      "AI อ่านกำหนดส่ง ความสำคัญ และโปรเจกต์ของแต่ละงาน แล้วเรียงให้รู้ว่าควรทำอะไรก่อน",
  },
];

const modules = [
  {
    icon: Megaphone,
    title: "คอนเทนต์มาร์เก็ตติ้ง",
    description:
      "วางแผนคอนเทนต์เป็นบอร์ดและปฏิทิน กำหนดช่องทางและเป้าโพสต์ พร้อมตั้งเวลาและโพสต์ขึ้น Facebook อัตโนมัติ",
  },
  {
    icon: BriefcaseBusiness,
    title: "รับสมัครงาน",
    description:
      "สร้างประกาศรับสมัคร ระบุตำแหน่ง จำนวน เงินเดือน และช่องทาง ติดตามตั้งแต่ร่างจนปิดรับ ในมุมมองลิสต์/บอร์ด/ปฏิทิน",
  },
  {
    icon: GraduationCap,
    title: "นักศึกษาฝึกงาน",
    description:
      "จัดการนักศึกษาฝึกงานรายคนและรายรุ่น ตั้งแต่ใบสมัคร ชั่วโมงทำงาน ไปจนถึงการตรวจ logbook โดยเมนเทอร์",
  },
  {
    icon: BookOpen,
    title: "คู่มือพนักงาน",
    description:
      "วิกิภายในแบบหลายระดับ รวมนโยบาย สวัสดิการ และวิธีทำงานต่าง ๆ ค้นหาได้ จัดการโดยแอดมิน",
  },
  {
    icon: Building2,
    title: "ข้อมูลบริษัทและทีม",
    description:
      "ไดเรกทอรีพนักงาน โครงสร้างองค์กร เป้าหมายบริษัท และประกาศข่าวสาร รวมไว้ในที่เดียว",
  },
  {
    icon: Trophy,
    title: "KPI และจัดอันดับ",
    description:
      "วัดผลทั้งทีมด้วยตัวชี้วัดเดียวกัน ดูค่าเฉลี่ยทีม จัดอันดับ และเจาะดูรายคนพร้อมฟีดแบ็ก",
  },
];

const integrations = [
  {
    icon: ShieldCheck,
    title: "Google Workspace",
    description: `ล็อกอินด้วยบัญชีบริษัท จำกัดเฉพาะ @${ALLOWED_EMAIL_DOMAIN}`,
  },
  {
    icon: Smartphone,
    title: "LINE",
    description: "แจ้งเตือนและสรุปงานตรงถึงมือถือ ผูกบัญชีด้วยรหัส",
  },
  {
    icon: Mail,
    title: "Gmail & Calendar",
    description: "ดึงอีเวนต์ปฏิทิน และส่งอีเมลแจ้งเตือนต่าง ๆ",
  },
  {
    icon: Bell,
    title: "แจ้งเตือนหลายช่องทาง",
    description: "LINE · อีเมล · กล่องในแอป ตามเวลาทำงานจริง",
  },
];

const dailyFlow = [
  {
    icon: MapPin,
    title: "เช้า",
    description:
      "เช็คอิน บันทึกแผนและอารมณ์ พร้อมรับสรุปงานวันนี้ที่ AI จัดลำดับให้ ส่งเข้า LINE",
  },
  {
    icon: ListTodo,
    title: "ระหว่างวัน",
    description:
      "อัปเดตสถานะงานบนบอร์ด คอมเมนต์ในโปรเจกต์ บันทึกการประชุม และความคืบหน้าเป้าหมาย",
  },
  {
    icon: Activity,
    title: "เย็น",
    description:
      "เช็คอินสรุปสิ่งที่ทำได้ ระบุอุปสรรค ทีมและหัวหน้าเห็นภาพรวมของวันทันที",
  },
  {
    icon: TrendingUp,
    title: "ทุกสัปดาห์",
    description:
      "ส่งรายงานไฮไลต์–อุปสรรค ระบบรวบเป็น KPI และจัดอันดับให้ CEO ดูผลทั้งทีม",
  },
];

const faqs = [
  {
    q: "ใช้บัญชีอะไรเข้าสู่ระบบ?",
    a: `ล็อกอินด้วยบัญชี Google ของบริษัทเท่านั้น (โดเมน @${ALLOWED_EMAIL_DOMAIN}) ผู้ใช้ใหม่จะอยู่สถานะรออนุมัติจนกว่าแอดมินจะยืนยัน`,
  },
  {
    q: "การเช็คอินบังคับเช็คพิกัด GPS ไหม?",
    a: "เลือกได้ระหว่างทำงานออฟฟิศหรือ WFH หากเลือกออนไซต์ ระบบจะตรวจพิกัดให้อยู่ในเขตที่กำหนด ส่วน WFH ไม่ต้องเช็คพิกัด",
  },
  {
    q: "ลูกค้าดูสถานะงานได้โดยไม่ต้องมีบัญชีไหม?",
    a: "ได้ หัวหน้าโปรเจกต์สร้างลิงก์สาธารณะแบบอ่านอย่างเดียวให้ลูกค้าดูสถานะงาน บันทึกประชุม และผลรีวิวได้ และเพิกถอนลิงก์เมื่อไหร่ก็ได้",
  },
  {
    q: "แจ้งเตือนผ่านช่องทางไหนบ้าง?",
    a: "LINE สำหรับเรื่องด่วน อีเมลสำหรับการอนุมัติและรายงาน และกล่องแจ้งเตือนในแอปที่รวมทุกเรื่อง โดยระบบจะไม่รบกวนนอกเวลาทำงานหรือช่วงที่ลา",
  },
  {
    q: "นักศึกษาฝึกงานใช้ระบบเดียวกันไหม?",
    a: "โมดูลฝึกงานเชื่อมกับฐานข้อมูลของระบบฝึกงานแยกต่างหาก เมนเทอร์และผู้ดูแลโครงการเข้าถึงผ่าน Morning เพื่อตรวจ logbook และติดตามชั่วโมงได้ในที่เดียว",
  },
];
