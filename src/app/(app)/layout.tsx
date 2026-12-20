import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar } from "@/components/layout/app-topbar";
import { getSidebarBadges } from "@/lib/sidebar-badges";
import { getMyProjectLinks } from "@/lib/projects/projects";
import { canAccessCrm } from "@/lib/crm/access";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  if (session.user.status !== "APPROVED") {
    redirect("/onboarding");
  }
  if (!session.user.active) redirect("/login?error=AccountDisabled");

  // Force first-time users to acknowledge rules before using the rest of the
  // system. /rules lives outside this layout so there's no loop.
  const me = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { rulesAcceptedAt: true, themePreference: true },
  });
  if (!me?.rulesAcceptedAt) redirect("/rules");

  // Account-bound theme: make the user's saved preference the source of truth so
  // it follows them to any device/browser. This inline script runs during HTML
  // parse (before paint), syncing localStorage + the <html> class to the DB value.
  const themePref = me.themePreference === "light" ? "light" : "dark";

  const [badges, myProjects] = await Promise.all([
    getSidebarBadges(session.user.id, session.user.role),
    getMyProjectLinks(session.user.id),
  ]);

  return (
    <div className="flex min-h-screen">
      <script
        dangerouslySetInnerHTML={{
          __html: `try{var t='${themePref}';localStorage.setItem('theme',t);document.documentElement.classList.toggle('dark',t!=='light');}catch(e){}`,
        }}
      />
      <AppSidebar role={session.user.role} badges={badges} projects={myProjects} crmAccess={canAccessCrm(session.user)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppTopbar badges={badges} projects={myProjects} />
        <main className="flex-1 overflow-x-clip p-4 sm:p-6 lg:p-8">
          <div className="app-content mx-auto min-w-0 max-w-7xl animate-fade-up">{children}</div>
        </main>
      </div>
    </div>
  );
}
