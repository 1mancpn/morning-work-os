import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav } from "@/components/layout/tab-nav";
import { EmployeesView } from "@/components/admin/employees-view";
import { TeamsView } from "@/components/admin/teams-view";
import { SyncPhotosButton } from "@/components/admin/sync-photos-button";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const sp = await searchParams;
  const tab = sp.tab === "teams" ? "teams" : "employees";

  const [userCount, teamCount] = await Promise.all([
    prisma.user.count(),
    prisma.team.count(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="people"
        title="People"
        description="พนักงาน โครงสร้างทีม และการจัดการสิทธิ์"
        actions={<SyncPhotosButton />}
      />

      <TabNav
        basePath="/admin/people"
        current={tab}
        tabs={[
          { key: "employees", label: "พนักงาน", count: userCount },
          { key: "teams", label: "ทีม", count: teamCount },
        ]}
      />

      <div>
        {tab === "employees" && <EmployeesView currentUserId={session!.user.id} />}
        {tab === "teams" && <TeamsView />}
      </div>
    </div>
  );
}
