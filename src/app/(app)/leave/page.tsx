import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { TabNav } from "@/components/layout/tab-nav";
import { LeaveForm } from "@/components/leave/leave-form";
import { LeaveList } from "@/components/leave/leave-list";
import { OvertimeForm } from "@/components/leave/overtime-form";
import { OvertimeList } from "@/components/leave/overtime-list";

export default async function LeavePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const session = await auth();
  const userId = session!.user.id;
  const sp = await searchParams;
  const tab = sp.tab === "ot" ? "ot" : "leave";

  const [leaves, overtimes, leavePending, otPending] = await Promise.all([
    tab === "leave" ? prisma.leaveRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }) : Promise.resolve([]),
    tab === "ot" ? prisma.overtimeRequest.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }) : Promise.resolve([]),
    prisma.leaveRequest.count({ where: { userId, status: "PENDING" } }),
    prisma.overtimeRequest.count({ where: { userId, status: "PENDING" } }),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader title="ขอลา / โอที" description="ส่งคำขอลา (พักผ่อน/ป่วย/กิจ) และคำขอทำโอที" />

      <TabNav
        basePath="/leave"
        current={tab}
        tabs={[
          { key: "leave", label: "ขอลา", count: leavePending, badge: leavePending > 0 ? "amber" : undefined },
          { key: "ot", label: "ขอโอที", count: otPending, badge: otPending > 0 ? "amber" : undefined },
        ]}
      />

      {tab === "leave" ? (
        <>
          <LeaveForm />
          <LeaveList leaves={leaves} canCancel />
        </>
      ) : (
        <>
          <OvertimeForm />
          <OvertimeList items={overtimes} canCancel />
        </>
      )}
    </div>
  );
}
