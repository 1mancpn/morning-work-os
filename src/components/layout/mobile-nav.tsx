"use client";

import { Fragment, useState } from "react";
import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Role } from "@prisma/client";
import type { SidebarBadges } from "@/lib/sidebar-badges";
import type { ProjectLink } from "@/components/layout/app-sidebar";
import {
  LayoutDashboard,
  ListTodo,
  CheckCircle2,
  Users,
  Settings,
  LineChart,
  Building2,
  Plug,
  UserSquare2,
  UserCheck2,
  FolderKanban,
  ClipboardList,
  CalendarDays,
  Mail,
  SlidersHorizontal,
  BookOpen,
  Gauge,
  Trophy,
  Megaphone,
  HelpCircle,
  ScrollText,
  GraduationCap,
  BookOpen as BookOpenCheck,
  Plane,
  PartyPopper,
  UserPlus,
  Newspaper,
  ChevronDown,
  Contact,
  Handshake,
  FileText,
  LifeBuoy,
  BarChart3,
} from "lucide-react";
import { TASK_BOARDS } from "@/lib/projects/boards";

type BadgeKey =
  | "tasksOverdue"
  | "checkinMissing"
  | "weeklyReportMissing"
  | "approvalsPending"
  | "checkinsMissingTeam"
  | "mentorLogbookPending"
  | "internshipApprovalsPending"
  | "internshipLeavesPending"
  | "internshipLogbookPending";

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: Role[];
  hideFromRoles?: Role[];
  badgeKey?: BadgeKey;
  badgeTone?: "red" | "amber" | "sky";
  mentorOnly?: boolean; // shown only when the user is a mentor (badges.isMentor)
  children?: { href: string; label: string }[]; // expandable sub-links (dropdown)
};

const ALL: NavItem[] = [
  { href: "/dashboard", label: "หน้าแรก", icon: LayoutDashboard },
  { href: "/checkin", label: "เช็คอิน", icon: CheckCircle2, badgeKey: "checkinMissing", badgeTone: "amber" },
  { href: "/tasks", label: "งานของฉัน", icon: ListTodo, badgeKey: "tasksOverdue", badgeTone: "red" },
  { href: "/projects", label: "โปรเจกต์", icon: FolderKanban },
  { href: "/calendar", label: "ปฏิทิน", icon: CalendarDays },
  { href: "/inbox", label: "Inbox", icon: Mail },
  { href: "/me", label: "ผลงานของฉัน", icon: Gauge },
  { href: "/leave", label: "ขอลา / โอที", icon: Plane },
  { href: "/company", label: "บริษัท", icon: Megaphone },
  { href: "/handbook", label: "Handbook", icon: BookOpen },
  { href: "/content", label: "Content", icon: Newspaper, children: [
    { href: "/content/channels", label: "เพจ & ช่องทาง" },
    { href: "/content", label: "คอนเทนต์" },
  ] },
  { href: "/mentor", label: "นักศึกษาของฉัน", icon: GraduationCap, mentorOnly: true },
  { href: "/mentor/logbook", label: "รีวิว Logbook", icon: BookOpenCheck, mentorOnly: true, badgeKey: "mentorLogbookPending", badgeTone: "amber" },
  { href: "/team", label: "ทีมของฉัน", icon: UserSquare2, roles: ["MANAGER", "CEO", "ADMIN"], hideFromRoles: ["CEO", "ADMIN"] },
  { href: "/ceo", label: "ภาพรวมองค์กร", icon: LineChart, roles: ["CEO", "ADMIN"] },
  { href: "/ceo/leaderboard", label: "Leaderboard", icon: Trophy, roles: ["CEO", "ADMIN"] },
  { href: "/ceo/tasks", label: "งานทั้งองค์กร", icon: ListTodo, roles: ["CEO", "ADMIN"] },
  { href: "/ceo/checkins", label: "เช็คอินทีม", icon: ClipboardList, roles: ["CEO", "ADMIN"], badgeKey: "checkinsMissingTeam", badgeTone: "amber" },
  { href: "/crm", label: "ภาพรวม CRM", icon: BarChart3, roles: ["CEO"] },
  { href: "/crm/customers", label: "ลูกค้า", icon: Contact, roles: ["CEO"] },
  { href: "/crm/deals", label: "ดีล / Pipeline", icon: Handshake, roles: ["CEO"] },
  { href: "/crm/activities", label: "กิจกรรม (CRM)", icon: CalendarDays, roles: ["CEO"] },
  { href: "/crm/documents", label: "เอกสารการขาย", icon: FileText, roles: ["CEO"] },
  { href: "/crm/support", label: "ซัพพอร์ต & SLA", icon: LifeBuoy, roles: ["CEO"] },
  { href: "/crm/reports", label: "รายงาน (CRM)", icon: LineChart, roles: ["CEO"] },
  { href: "/crm/settings", label: "ตั้งค่า CRM", icon: SlidersHorizontal, roles: ["CEO"] },
  { href: "/admin/people", label: "Employees", icon: Users, roles: ["CEO", "ADMIN"] },
  { href: "/admin/approvals", label: "Approvals", icon: UserCheck2, roles: ["CEO", "ADMIN"], badgeKey: "approvalsPending", badgeTone: "red" },
  { href: "/recruit", label: "รับสมัครงาน", icon: UserPlus, roles: ["CEO", "ADMIN"] },
  { href: "/admin/projects", label: "จัดการโปรเจค", icon: FolderKanban, roles: ["CEO", "ADMIN", "MANAGER"] },
  { href: "/internship", label: "Internship", icon: GraduationCap, roles: ["CEO", "ADMIN"] },
  { href: "/internship/logbook", label: "Logbook Review", icon: BookOpenCheck, roles: ["CEO", "ADMIN"], badgeKey: "internshipLogbookPending", badgeTone: "amber" },
  { href: "/internship/approvals", label: "คำขออนุมัติ (ฝึกงาน)", icon: UserCheck2, roles: ["CEO", "ADMIN"], badgeKey: "internshipApprovalsPending", badgeTone: "red" },
  { href: "/internship/leaves", label: "คำขอลา (ฝึกงาน)", icon: Plane, roles: ["CEO", "ADMIN"], badgeKey: "internshipLeavesPending", badgeTone: "amber" },
  { href: "/internship/events", label: "Events (ฝึกงาน)", icon: CalendarDays, roles: ["CEO", "ADMIN"] },
  { href: "/internship/holidays", label: "วันหยุด (ฝึกงาน)", icon: PartyPopper, roles: ["CEO", "ADMIN"] },
  { href: "/admin/company", label: "จัดการบริษัท", icon: Building2, roles: ["CEO", "ADMIN"] },
  { href: "/admin/integrations", label: "Integrations", icon: Plug, roles: ["CEO", "ADMIN"] },
  { href: "/guide", label: "วิธีใช้งาน", icon: HelpCircle },
  { href: "/rules", label: "ระเบียบการใช้งาน", icon: ScrollText },
  { href: "/settings", label: "ตั้งค่า", icon: Settings },
];

export function MobileNav({ role, badges, projects = [], crmAccess = false }: { role: Role; badges: SidebarBadges; projects?: ProjectLink[]; crmAccess?: boolean }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggleProject = (id: string) => setExpanded((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const pathname = usePathname();
  const items = ALL.filter((i) => {
    // CRM: เห็นได้เมื่ออยู่ใน allowlist (crmAccess) หรือ role อนุญาต
    if (i.href === "/crm" || i.href.startsWith("/crm/")) return crmAccess || (!!i.roles && i.roles.includes(role));
    return (!i.roles || i.roles.includes(role)) && !i.hideFromRoles?.includes(role) && (!i.mentorOnly || badges.isMentor);
  });
  const matched = items
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length);
  const activeHref = matched[0]?.href ?? null;

  // Total count for hamburger icon badge
  const totalAlerts =
    badges.tasksOverdue +
    badges.checkinMissing +
    badges.approvalsPending +
    badges.checkinsMissingTeam +
    badges.mentorLogbookPending +
    badges.internshipApprovalsPending +
    badges.internshipLeavesPending +
    badges.internshipLogbookPending;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative md:hidden">
          <Menu className="size-5" />
          {totalAlerts > 0 && (
            <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
              {totalAlerts > 9 ? "9+" : totalAlerts}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" aria-describedby={undefined} className="h-dvh w-72 gap-0 border-tint/10 bg-background/95 p-0 backdrop-blur">
        <SheetTitle className="sr-only">เมนู</SheetTitle>
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-tint/5 px-6">
          <img src="/logo-sun.png" alt="Morning Standup" className="size-9 shrink-0" />
          <div className="leading-tight">
            <div className="font-semibold">Morning Standup</div>
            <div className="text-[10px] font-mono text-muted-foreground">by Codelabs Tech</div>
          </div>
        </div>
        <nav
          className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain p-3"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)", WebkitOverflowScrolling: "touch" }}
        >
          {items.map((item) => {
            const active = activeHref === item.href;
            const count = item.badgeKey ? badges[item.badgeKey] : 0;
            return (
              <Fragment key={item.href}>
                {item.children && item.children.length > 0 ? (
                  <div className={cn("flex items-center gap-1 rounded-lg", active && "bg-tint/10")}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn("flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-sm transition-colors", active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                    >
                      <item.icon className="size-4" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {count > 0 && <NavBadge count={count} tone={item.badgeTone ?? "red"} />}
                    </Link>
                    <button type="button" onClick={() => toggleProject(item.href)} aria-label="กาง/ย่อ" className="shrink-0 rounded p-1.5 text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">
                      <ChevronDown className={cn("size-4 transition-transform", expanded.has(item.href) && "rotate-180")} />
                    </button>
                  </div>
                ) : (
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                      active ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
                    )}
                  >
                    <item.icon className="size-4" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {count > 0 && <NavBadge count={count} tone={item.badgeTone ?? "red"} />}
                  </Link>
                )}
                {item.children && item.children.length > 0 && expanded.has(item.href) && (
                  <div className="mb-1 ml-5 space-y-0.5 border-l border-tint/10 pl-2">
                    {item.children.map((s) => {
                      const sActive = pathname === s.href;
                      return (
                        <Link key={s.href} href={s.href} onClick={() => setOpen(false)} className={cn("block rounded-md px-2.5 py-1.5 text-[12px] transition-colors", sActive ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground")}>
                          {s.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
                {item.href === "/projects" && projects.length > 0 && (
                  <div className="mb-1 ml-5 space-y-0.5 border-l border-tint/10 pl-2">
                    {projects.map((p) => {
                      const pActive = pathname === `/projects/${p.slug}` || pathname.startsWith(`/projects/${p.slug}/`);
                      const isOpen = expanded.has(p.id);
                      const boards = p.boards && p.boards.length ? p.boards : TASK_BOARDS;
                      const subs = [
                        { href: `/projects/${p.slug}/summary`, label: "Summary" },
                        { href: `/projects/${p.slug}`, label: "Overview" },
                        ...boards.map((b) => ({ href: `/projects/${p.slug}/${b.key}`, label: b.label })),
                      ];
                      return (
                        <div key={p.id}>
                          <div className={cn("flex items-center gap-1 rounded-md", pActive && "bg-tint/10")}>
                            <Link
                              href={`/projects/${p.slug}/summary`}
                              onClick={() => setOpen(false)}
                              className={cn("flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-[13px] transition-colors", pActive ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                            >
                              {p.logoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={p.logoUrl} alt="" className="size-4 shrink-0 rounded object-contain" />
                              ) : (
                                <span className="size-1.5 shrink-0 rounded-full" style={{ background: p.color ?? "#a1a1aa" }} />
                              )}
                              <span className="flex-1 truncate">{p.name}</span>
                            </Link>
                            <button type="button" onClick={() => toggleProject(p.id)} aria-label="กาง/ย่อ" className="shrink-0 rounded p-1.5 text-muted-foreground transition hover:bg-tint/10 hover:text-foreground">
                              <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} />
                            </button>
                          </div>
                          {isOpen && (
                            <div className="ml-4 mt-0.5 space-y-0.5 border-l border-tint/10 pl-2">
                              {subs.map((s) => {
                                const sActive = pathname === s.href || (s.href !== `/projects/${p.slug}` && pathname.startsWith(s.href + "/"));
                                return (
                                  <Link key={s.href} href={s.href} onClick={() => setOpen(false)} className={cn("block rounded-md px-2.5 py-1.5 text-[12px] transition-colors", sActive ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground")}>
                                    {s.label}
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Fragment>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

function NavBadge({ count, tone }: { count: number; tone: "red" | "amber" | "sky" }) {
  const styles = {
    red: "bg-red-500/20 text-red-600 dark:text-red-300 border-red-500/30",
    amber: "bg-amber-500/20 text-amber-700 dark:text-amber-200 border-amber-500/30",
    sky: "bg-sky-500/20 text-sky-700 dark:text-sky-200 border-sky-500/30",
  };
  return (
    <span
      className={cn(
        "flex min-w-[18px] items-center justify-center rounded-full border px-1.5 text-[10px] font-semibold tabular-nums",
        styles[tone],
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
