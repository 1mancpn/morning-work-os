import { prisma } from "@/lib/prisma";
import { LeaveList } from "@/components/leave/leave-list";

export async function LeaveApprovalsView() {
  const leaves = await prisma.leaveRequest.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { user: { select: { name: true, email: true, image: true } } },
    take: 100,
  });
  return <LeaveList leaves={leaves} canApprove />;
}
