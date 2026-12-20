"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Role } from "@prisma/client";
import type { SidebarBadges } from "@/lib/sidebar-badges";
import { TASK_BOARDS } from "@/lib/projects/boards";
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
  Plane,
  PartyPopper,
  Gauge,
  Trophy,
  Megaphone,
  HelpCircle,
  GraduationCap,
  BookOpen as BookOpenCheck,
  UserCheck2 as UserCheck2Icon,
  ScrollText,
  Newspaper,
  UserPlus,
  Contact,
  Handshake,
  FileText,
  LifeBuoy,
  BarChart3,
} from "lucide-react";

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

type NavChild = { href: string; label: string; color?: string | null; logoUrl?: string | null; children?: { href: string; label: string }[] };

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: Role[];
  hideFromRoles?: Role[];
  badgeKey?: BadgeKey;
  badgeTone?: "red" | "amber" | "sky";
  children?: NavChild[];
};

export type ProjectLink = { id: string; slug: string; name: string; color: string | null; logoUrl: string | null; boards?: { key: string; label: string }[] };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "หน้าแรก", icon: LayoutDashboard, badgeKey: "weeklyReportMissing", badgeTone: "red" },
  { href: "/checkin", label: "เช็คอิน", icon: CheckCircle2, badgeKey: "checkinMissing", badgeTone: "amber" },
  { href: "/tasks", label: "งานของฉัน", icon: ListTodo, badgeKey: "tasksOverdue", badgeTone: "red" },
  { href: "/projects", label: "โปรเจกต์", icon: FolderKanban },
  { href: "/calendar", label: "ปฏิทิน", icon: CalendarDays },
  { href: "/inbox", label: "Inbox", icon: Mail },
  { href: "/me", label: "ผลงานของฉัน", icon: Gauge },
  { href: "/leave", label: "ขอลา / โอที", icon: Plane },
  { href: "/company", label: "บริษัท", icon: Megaphone },
  { href: "/handbook", label: "Handbook", icon: BookOpen },
];

const CONTENT_NAV: NavItem[] = [
  {
    href: "/content",
    label: "Content",
    icon: Newspaper,
    children: [
      { href: "/content/channels", label: "เพจ & ช่องทาง" },
      { href: "/content", label: "คอนเทนต์" },
    ],
  },
];

const MGR_NAV: NavItem[] = [
  { href: "/team", label: "ทีมของฉัน", icon: UserSquare2, roles: ["MANAGER", "CEO", "ADMIN"], hideFromRoles: ["CEO", "ADMIN"] },
];

const CEO_NAV: NavItem[] = [
  { href: "/ceo", label: "ภาพรวมองค์กร", icon: LineChart, roles: ["CEO", "ADMIN"] },
  { href: "/ceo/leaderboard", label: "Leaderboard", icon: Trophy, roles: ["CEO", "ADMIN"] },
  { href: "/ceo/tasks", label: "งานทั้งองค์กร", icon: ListTodo, roles: ["CEO", "ADMIN"] },
  { href: "/ceo/checkins", label: "เช็คอินทีม", icon: ClipboardList, roles: ["CEO", "ADMIN"], badgeKey: "checkinsMissingTeam", badgeTone: "amber" },
];

// CRM (งานขาย) — เห็นเฉพาะ CEO ก่อน
const CRM_NAV: NavItem[] = [
  { href: "/crm", label: "ภาพรวม CRM", icon: BarChart3, roles: ["CEO"] },
  { href: "/crm/customers", label: "ลูกค้า", icon: Contact, roles: ["CEO"] },
  { href: "/crm/deals", label: "ดีล / Pipeline", icon: Handshake, roles: ["CEO"] },
  { href: "/crm/activities", label: "กิจกรรม", icon: CalendarDays, roles: ["CEO"] },
  { href: "/crm/documents", label: "เอกสารการขาย", icon: FileText, roles: ["CEO"] },
  { href: "/crm/support", label: "ซัพพอร์ต & SLA", icon: LifeBuoy, roles: ["CEO"] },
  { href: "/crm/reports", label: "รายงาน", icon: LineChart, roles: ["CEO"] },
  { href: "/crm/settings", label: "ตั้งค่า CRM", icon: SlidersHorizontal, roles: ["CEO"] },
];

const PEOPLE_NAV: NavItem[] = [
  { href: "/admin/people", label: "Employees", icon: Users, roles: ["CEO", "ADMIN"] },
  { href: "/admin/approvals", label: "Approvals", icon: UserCheck2, roles: ["CEO", "ADMIN"], badgeKey: "approvalsPending", badgeTone: "red" },
  { href: "/recruit", label: "รับสมัครงาน", icon: UserPlus, roles: ["CEO", "ADMIN"] },
  { href: "/admin/projects", label: "จัดการโปรเจค", icon: FolderKanban, roles: ["CEO", "ADMIN", "MANAGER"] },
];

const MENTOR_NAV: NavItem[] = [
  { href: "/mentor", label: "นักศึกษาของฉัน", icon: GraduationCap },
  { href: "/mentor/logbook", label: "รีวิว Logbook", icon: BookOpenCheck, badgeKey: "mentorLogbookPending", badgeTone: "amber" },
];

const INTERNSHIP_NAV: NavItem[] = [
  { href: "/internship", label: "ภาพรวมนักศึกษา", icon: GraduationCap, roles: ["CEO", "ADMIN"] },
  { href: "/internship/logbook", label: "Logbook Review", icon: BookOpenCheck, roles: ["CEO", "ADMIN"], badgeKey: "internshipLogbookPending", badgeTone: "amber" },
  { href: "/internship/approvals", label: "คำขออนุมัติ", icon: UserCheck2Icon, roles: ["CEO", "ADMIN"], badgeKey: "internshipApprovalsPending", badgeTone: "red" },
  { href: "/internship/leaves", label: "คำขอลา", icon: Plane, roles: ["CEO", "ADMIN"], badgeKey: "internshipLeavesPending", badgeTone: "amber" },
  { href: "/internship/events", label: "Events", icon: CalendarDays, roles: ["CEO", "ADMIN"] },
  { href: "/internship/holidays", label: "วันหยุด", icon: PartyPopper, roles: ["CEO", "ADMIN"] },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin/company", label: "จัดการบริษัท", icon: Building2, roles: ["CEO", "ADMIN"] },
  { href: "/admin/integrations", label: "Integrations", icon: Plug, roles: ["CEO", "ADMIN"] },
];

const BOTTOM_NAV: NavItem[] = [
  { href: "/guide", label: "วิธีใช้งาน", icon: HelpCircle },
  { href: "/rules", label: "ระเบียบการใช้งาน", icon: ScrollText },
  { href: "/settings", label: "ตั้งค่า", icon: Settings },
];

function isVisible(item: NavItem, role: Role) {
  if (item.roles && !item.roles.includes(role)) return false;
  if (item.hideFromRoles?.includes(role)) return false;
  return true;
}

function computeActiveHref(pathname: string, allHrefs: string[]) {
  const matches = allHrefs
    .filter((h) => pathname === h || pathname.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length);
  return matches[0] ?? null;
}

export function AppSidebar({
  role,
  badges,
  projects = [],
  crmAccess = false,
}: {
  role: Role;
  badges: SidebarBadges;
  projects?: ProjectLink[];
  crmAccess?: boolean;
}) {
  const pathname = usePathname();

  // Attach the user's projects as a submenu under the "โปรเจกต์" nav item.
  const projectChildren: NavChild[] = projects.map((p) => ({
    // Clicking a project always lands on its Summary tab.
    href: `/projects/${p.slug}/summary`,
    label: p.name,
    color: p.color,
    logoUrl: p.logoUrl,
    children: [
      { href: `/projects/${p.slug}/summary`, label: "Summary" },
      { href: `/projects/${p.slug}`, label: "Overview" },
      ...(p.boards && p.boards.length > 0 ? p.boards : TASK_BOARDS).map((b) => ({ href: `/projects/${p.slug}/${b.key}`, label: b.label })),
    ],
  }));
  const workspaceNav: NavItem[] = NAV.map((i) =>
    i.href === "/projects" ? { ...i, children: projectChildren } : i,
  );

  // CRM เห็นได้เมื่อ role อนุญาต หรือถูกใส่ allowlist (crmAccess) — ไม่งั้นกรองตาม role ปกติ
  const crmNavItems = crmAccess ? CRM_NAV : CRM_NAV.filter((i) => isVisible(i, role));
  const allItems = [...[...workspaceNav, ...CONTENT_NAV, ...MGR_NAV, ...MENTOR_NAV, ...CEO_NAV, ...PEOPLE_NAV, ...INTERNSHIP_NAV, ...ADMIN_NAV, ...BOTTOM_NAV].filter((i) => isVisible(i, role)), ...crmNavItems];
  const allHrefs = allItems.flatMap((i) => [i.href, ...(i.children?.map((c) => c.href) ?? [])]);
  // A task detail page isn't necessarily "my tasks" — don't light up the งานของฉัน
  // item for it (the kanban view /tasks/kanban still does). Covers both the standalone
  // /tasks/<id> and the project-scoped /projects/<slug>/tasks/<id>.
  const isTaskDetail =
    (/^\/tasks\/[^/]+$/.test(pathname) && pathname !== "/tasks/kanban") ||
    /^\/projects\/[^/]+\/tasks\/[^/]+$/.test(pathname);
  const activeHref = isTaskDetail ? null : computeActiveHref(pathname, allHrefs);

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-tint/10 bg-tint/[0.03] backdrop-blur md:flex">
      <Link href="/dashboard" className="flex h-16 shrink-0 items-center gap-2.5 border-b border-tint/10 px-5 transition-colors hover:bg-tint/[0.03]">
        <img src="/logo-sun.png" alt="" className="size-8 shrink-0" />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold tracking-tight text-foreground">Morning Standup</div>
          <div className="text-[10px] font-mono text-muted-foreground">by Codelabs Tech</div>
        </div>
      </Link>

      <nav className="scrollbar-idle-hide flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-3">
        <NavGroup label="Workspace" items={workspaceNav.filter((i) => isVisible(i, role))} activeHref={activeHref} badges={badges} />

        <NavGroup label="Content" items={CONTENT_NAV} activeHref={activeHref} badges={badges} />

        {MGR_NAV.some((i) => isVisible(i, role)) && (
          <NavGroup label="Manager" items={MGR_NAV.filter((i) => isVisible(i, role))} activeHref={activeHref} badges={badges} />
        )}

        {badges.isMentor && (
          <NavGroup label="Mentor" items={MENTOR_NAV} activeHref={activeHref} badges={badges} />
        )}

        {CEO_NAV.some((i) => isVisible(i, role)) && (
          <NavGroup label="องค์กร" items={CEO_NAV.filter((i) => isVisible(i, role))} activeHref={activeHref} badges={badges} />
        )}

        {crmNavItems.length > 0 && (
          <NavGroup label="ขาย / CRM" items={crmNavItems} activeHref={activeHref} badges={badges} />
        )}

        {PEOPLE_NAV.some((i) => isVisible(i, role)) && (
          <NavGroup label="บุคคล & งาน" items={PEOPLE_NAV.filter((i) => isVisible(i, role))} activeHref={activeHref} badges={badges} />
        )}

        {INTERNSHIP_NAV.some((i) => isVisible(i, role)) && (
          <NavGroup label="Internship" items={INTERNSHIP_NAV.filter((i) => isVisible(i, role))} activeHref={activeHref} badges={badges} />
        )}

        {ADMIN_NAV.some((i) => isVisible(i, role)) && (
          <NavGroup label="Admin" items={ADMIN_NAV.filter((i) => isVisible(i, role))} activeHref={activeHref} badges={badges} />
        )}

        <div className="flex-1" />

        <NavGroup items={BOTTOM_NAV} activeHref={activeHref} badges={badges} />
      </nav>
    </aside>
  );
}

function NavGroup({
  label,
  items,
  activeHref,
  badges,
}: {
  label?: string;
  items: NavItem[];
  activeHref: string | null;
  badges: SidebarBadges;
}) {
  const hasActive = items.some((i) => i.href === activeHref);
  const [open, setOpen] = useState(true);
  const storageKey = label ? `sidebar-group-${label}` : null;

  useEffect(() => {
    if (!storageKey) return;
    const saved = localStorage.getItem(storageKey);
    if (saved === "closed") setOpen(false);
    else if (saved === "open") setOpen(true);
  }, [storageKey]);

  // Auto-expand if active item is inside
  useEffect(() => {
    if (hasActive && !open) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActive]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (storageKey) localStorage.setItem(storageKey, next ? "open" : "closed");
  };

  // Sum of badge counts for this group (shown when collapsed)
  const totalBadge = items.reduce((sum, i) => sum + (i.badgeKey ? badges[i.badgeKey] : 0), 0);

  return (
    <div className="mb-2">
      {label ? (
        <button
          type="button"
          onClick={toggle}
          className="group flex w-full items-center gap-1 rounded px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground transition hover:text-muted-foreground"
        >
          <ChevronDown className={cn("size-3 shrink-0 transition-transform duration-300 ease-out", !open && "-rotate-90")} />
          <span className="flex-1 text-left">{label}</span>
          {!open && totalBadge > 0 && (
            <span className="rounded-full bg-red-500/20 px-1.5 font-mono text-[9px] text-red-600 dark:text-red-300">
              {totalBadge}
            </span>
          )}
        </button>
      ) : null}

      <div className={cn("overflow-hidden transition-[max-height] duration-300 ease-out", open ? "max-h-[1500px]" : "max-h-0")}>
        <div>
        {items.map((item) => {
          const active = activeHref === item.href;
          const count = item.badgeKey ? badges[item.badgeKey] : 0;
          if (item.children) {
            return <NavItemWithChildren key={item.href} item={item} activeHref={activeHref} />;
          }
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active ? "bg-tint/[0.14] text-foreground font-medium" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
              )}
            >
              <item.icon className={cn("size-4", active ? "text-foreground" : "text-muted-foreground group-hover:text-muted-foreground")} />
              <span className="flex-1 truncate">{item.label}</span>
              {count > 0 && <NavBadge count={count} tone={item.badgeTone ?? "red"} />}
            </Link>
          );
        })}
        </div>
      </div>
    </div>
  );
}

function NavItemWithChildren({ item, activeHref }: { item: NavItem; activeHref: string | null }) {
  const parentActive = activeHref === item.href;
  const childActive = item.children?.some((c) => c.href === activeHref) ?? false;
  const hasChildren = (item.children?.length ?? 0) > 0;
  const [open, setOpen] = useState(parentActive || childActive);

  // Auto-expand when navigating into one of the children.
  useEffect(() => {
    if (childActive && !open) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [childActive]);

  return (
    <div>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-lg pl-3 pr-1.5 text-sm transition-colors",
          parentActive ? "bg-tint/[0.14] text-foreground font-medium" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
        )}
      >
        <Link href={item.href} className="flex min-w-0 flex-1 items-center gap-3 py-2">
          <item.icon className={cn("size-4", parentActive ? "text-foreground" : "text-muted-foreground group-hover:text-muted-foreground")} />
          <span className="flex-1 truncate">{item.label}</span>
        </Link>
        {hasChildren && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="shrink-0 rounded p-1 text-muted-foreground transition hover:text-foreground"
            aria-label="แสดง/ซ่อนโปรเจกต์"
          >
            <ChevronDown className={cn("size-3.5 transition-transform duration-300 ease-out", !open && "-rotate-90")} />
          </button>
        )}
      </div>

      {hasChildren && (
        <div className={cn("overflow-hidden transition-[max-height] duration-300 ease-out", open ? "max-h-[1500px]" : "max-h-0")}>
          <div className="ml-4 mt-0.5 space-y-0.5 border-l border-tint/10 pl-2">
            {item.children!.map((c) => (
              <NavSubItem key={c.href} child={c} activeHref={activeHref} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function NavSubItem({ child, activeHref }: { child: NavChild; activeHref: string | null }) {
  const hasKids = (child.children?.length ?? 0) > 0;
  const active = activeHref === child.href;
  const [open, setOpen] = useState(active);

  // Expand the active project's board list automatically.
  useEffect(() => {
    if (active && !open) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const row = (
    <Link
      href={child.href}
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
        active ? "bg-tint/[0.14] text-foreground font-medium" : "text-muted-foreground hover:bg-tint/5 hover:text-foreground",
      )}
    >
      {child.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={child.logoUrl} alt="" className="size-4 shrink-0 rounded object-contain" />
      ) : child.color !== undefined ? (
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: child.color ?? "#a1a1aa" }} />
      ) : null}
      <span className="flex-1 truncate">{child.label}</span>
    </Link>
  );

  if (!hasKids) return row;

  return (
    <div>
      <div className="flex items-center gap-1">
        {row}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="shrink-0 rounded p-1 text-muted-foreground transition hover:text-foreground"
          aria-label="แสดง/ซ่อนบอร์ด"
        >
          <ChevronDown className={cn("size-3 transition-transform duration-300 ease-out", !open && "-rotate-90")} />
        </button>
      </div>
      <div className={cn("overflow-hidden transition-[max-height] duration-300 ease-out", open ? "max-h-[600px]" : "max-h-0")}>
        <div className="ml-3 mt-0.5 space-y-0.5 border-l border-tint/10 pl-2">
          {child.children!.map((g) => (
            <Link
              key={g.href}
              href={g.href}
              className="block truncate rounded px-2 py-1 text-[12px] text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
            >
              {g.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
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
