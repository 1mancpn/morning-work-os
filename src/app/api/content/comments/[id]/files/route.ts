import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIR = "/app/uploads/content-files";
const MAX_BYTES = 100 * 1024 * 1024;
const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "avif"]);
const VIDEO_EXT = new Set(["mp4", "mov", "webm", "m4v", "avi", "mkv"]);

// Attach an image/file to a content comment.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id: commentId } = await params;
  const comment = await prisma.contentComment.findUnique({ where: { id: commentId }, select: { id: true, contentItemId: true } });
  if (!comment) return NextResponse.json({ error: "not found" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "ไฟล์ใหญ่เกิน 100MB" }, { status: 413 });

  const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6) || "bin";
  await fs.mkdir(DIR, { recursive: true });
  const stored = `${randomUUID()}.${ext}`;
  await fs.writeFile(path.join(DIR, stored), Buffer.from(await file.arrayBuffer()));

  const attachment = await prisma.contentAttachment.create({
    data: {
      contentItemId: comment.contentItemId,
      commentId,
      kind: "comment",
      url: `/api/content/file/${stored}`,
      name: file.name,
      isImage: IMAGE_EXT.has(ext),
      isVideo: VIDEO_EXT.has(ext),
      mimeType: file.type || null,
      size: file.size,
      createdById: session.user.id,
    },
  });
  return NextResponse.json(attachment);
}
