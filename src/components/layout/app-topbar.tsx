import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAccessCrm } from "@/lib/crm/access";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NotificationBell } from "@/components/layout/notification-bell";
import { LayoutWidthToggle } from "@/components/layout/layout-width-toggle";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LogoutMenuItem } from "@/components/layout/logout-menu-item";
import type { SidebarBadges } from "@/lib/sidebar-badges";
import type { ProjectLink } from "@/components/layout/app-sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { User } from "lucide-react";
import { formatThaiDate } from "@/lib/utils";
import { notificationHref } from "@/lib/notifications/href";
import { notificationKind } from "@/lib/notifications/style";

export async function AppTopbar({ badges, projects = [] }: { badges: SidebarBadges; projects?: ProjectLink[] }) {
  const session = await auth();
  const user = session?.user;
  if (!user) return null;

  const [notiRows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { id: true, subject: true, body: true, payload: true, createdAt: true, readAt: true },
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  const notiItems = notiRows.map((n) => ({
    id: n.id,
    subject: n.subject,
    body: n.body,
    href: notificationHref(n.payload, n.subject),
    kind: notificationKind(n.payload, n.subject),
    createdAt: n.createdAt.toISOString(),
    read: n.readAt != null,
  }));

  const roleColor: Record<string, string> = {
    CEO: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30",
    ADMIN: "bg-purple-500/10 text-purple-300 border-purple-500/30",
    MANAGER: "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/30",
    EMPLOYEE: "bg-zinc-500/10 text-muted-foreground border-zinc-500/30",
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-tint/10 bg-background/70 px-4 backdrop-blur-lg md:px-6">
      <div className="flex items-center gap-2">
        <MobileNav role={user.role} badges={badges} projects={projects} crmAccess={canAccessCrm(user)} />
        <div className="hidden text-sm text-muted-foreground sm:block">{formatThaiDate(new Date())}</div>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="outline" className={roleColor[user.role]}>{user.role}</Badge>

        <div className="flex items-center gap-0.5">
          <ThemeToggle />
          <LayoutWidthToggle />
          <NotificationBell items={notiItems} unread={unread} />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2 hover:bg-tint/5">
              <Avatar className="size-7">
                {user.image && <AvatarImage src={user.image} />}
                <AvatarFallback className="bg-muted text-xs">
                  {user.name?.[0] ?? user.email?.[0] ?? "?"}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-[120px] truncate text-sm sm:inline">{user.name ?? user.email}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col">
                <span className="text-sm font-medium">{user.name}</span>
                <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href="/settings" className="cursor-pointer">
                <User className="mr-2 size-4" /> โปรไฟล์
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <LogoutMenuItem />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
