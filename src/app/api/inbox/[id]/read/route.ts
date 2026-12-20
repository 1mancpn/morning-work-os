import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  await prisma.emailRead.upsert({
    where: { userId_messageId: { userId: session.user.id, messageId: id } },
    create: { userId: session.user.id, messageId: id },
    update: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  await prisma.emailRead.deleteMany({
    where: { userId: session.user.id, messageId: id },
  });
  return NextResponse.json({ ok: true });
}
