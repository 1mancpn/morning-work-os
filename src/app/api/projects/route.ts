import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const projects = await prisma.project.findMany({
    where: { status: { in: ["ACTIVE", "PLANNING"] } },
    select: {
      id: true, name: true, color: true, logoUrl: true,
      boards: { select: { key: true, label: true }, orderBy: { order: "asc" } },
      owner: { select: { id: true, name: true, email: true, image: true } },
      members: { select: { id: true, name: true, email: true, image: true }, orderBy: { name: "asc" } },
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ projects });
}
