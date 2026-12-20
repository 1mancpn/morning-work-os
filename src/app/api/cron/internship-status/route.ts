import { NextResponse } from "next/server";
import { internPrisma } from "@/lib/intern-prisma";

export const maxDuration = 60;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const now = new Date();

  const activated = await internPrisma.internship.updateMany({
    where: { status: "PENDING", startDate: { not: null } },
    data: { status: "ACTIVE" },
  });

  const completed = await internPrisma.internship.updateMany({
    where: { status: "ACTIVE", endDate: { lt: now } },
    data: { status: "COMPLETED" },
  });

  return NextResponse.json({
    activated: activated.count,
    completed: completed.count,
    ranAt: now.toISOString(),
  });
}
