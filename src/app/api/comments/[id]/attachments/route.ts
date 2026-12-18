import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 25 * 1024 * 1024;
const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id: commentId } = await params;
  const comment = await prisma.taskComment.findUnique({
    where: { id: commentId },
    select: { id: true, taskId: true, authorEmail: true, task: { select: { assigneeId: true, creatorId: true } } },
  });
  if (!comment) return NextResponse.json({ error: "not found" }, { status: 404 });

  const isAuthor = comment.authorEmail === session.user.email;
  const isTaskOwner = comment.task.assigneeId === session.user.id || comment.task.creatorId === session.user.id;
  const isAdmin = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);
  if (!isAuthor && !isTaskOwner && !isAdmin) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const form = await req.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: "no files" }, { status: 400 });

  const dir = path.join(UPLOADS_DIR, `comment-${commentId}`);
  await fs.mkdir(dir, { recursive: true });

  const created = [];
  for (const file of files) {
    if (file.size === 0) continue;
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: `ไฟล์ใหญ่เกิน (${file.name})` }, { status: 413 });
    }
    const externalId = randomUUID();
    const buf = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(dir, externalId), buf);
    const mime = file.type || "application/octet-stream";
    const row = await prisma.taskAttachment.create({
      data: {
        taskId: comment.taskId,
        commentId,
        source: "MANUAL",
        externalId,
        filename: file.name,
        mimeType: mime,
        size: file.size,
        isImage: mime.startsWith("image/"),
        isVideo: mime.startsWith("video/"),
        contentUrl: `comment-${commentId}/${externalId}`,
      },
    });
    created.push({ id: row.id, filename: row.filename });
  }

  revalidatePath(`/tasks/${comment.taskId}`);
  return NextResponse.json({ created });
}
