import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { isTaskAssignee } from "@/lib/tasks/tasks";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Shares the project-images dir + /api/projects/image/<file> serve route.
const DIR = "/app/uploads/project-images";
const MAX_BYTES = 10 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const task = await prisma.task.findUnique({ where: { id }, select: { assigneeId: true, assignees: { select: { id: true } } } });
  if (!task) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!isTaskAssignee(task, session.user.id) && !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "ไฟล์ใหญ่เกิน 10MB" }, { status: 413 });
  const ext = EXT[file.type];
  if (!ext) return NextResponse.json({ error: "รองรับรูปภาพเท่านั้น" }, { status: 400 });

  await fs.mkdir(DIR, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  await fs.writeFile(path.join(DIR, filename), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/api/projects/image/${filename}` });
}
