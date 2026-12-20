import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { isTaskAssignee } from "@/lib/tasks/tasks";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB
const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id: taskId } = await params;
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { assigneeId: true, creatorId: true, assignees: { select: { id: true } } },
  });
  if (!task) return NextResponse.json({ error: "not found" }, { status: 404 });

  const isOwner = isTaskAssignee(task, session.user.id) || task.creatorId === session.user.id;
  const isAdmin = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);
  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const form = await req.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: "no files" }, { status: 400 });
  }

  const taskDir = path.join(UPLOADS_DIR, taskId);
  await fs.mkdir(taskDir, { recursive: true });

  const created = [];
  for (const file of files) {
    if (file.size === 0) continue;
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: `ไฟล์ใหญ่เกิน (${file.name} > ${MAX_BYTES / 1024 / 1024}MB)` },
        { status: 413 },
      );
    }
    const externalId = randomUUID();
    const storagePath = path.join(taskDir, externalId);
    const buf = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(storagePath, buf);

    const mime = file.type || "application/octet-stream";
    const row = await prisma.taskAttachment.create({
      data: {
        taskId,
        source: "MANUAL",
        externalId,
        filename: file.name,
        mimeType: mime,
        size: file.size,
        isImage: mime.startsWith("image/"),
        isVideo: mime.startsWith("video/"),
        contentUrl: `${taskId}/${externalId}`, // relative path under uploads dir
      },
    });
    created.push({ id: row.id, filename: row.filename });
  }

  revalidatePath(`/tasks/${taskId}`);
  return NextResponse.json({ created });
}
