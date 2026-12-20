import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIR = "/app/uploads/recruit-files";
const MAX_BYTES = 100 * 1024 * 1024;
const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "avif"]);
const VIDEO_EXT = new Set(["mp4", "mov", "webm", "m4v", "avi", "mkv"]);

// อัปโหลดได้เฉพาะ CEO/ADMIN (เหมือนสิทธิ์เขียนประกาศรับสมัคร)
function canManage(role?: string) {
  return role === "CEO" || role === "ADMIN";
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!canManage(session.user.role)) return NextResponse.json({ error: "ไม่มีสิทธิ์" }, { status: 403 });

  const { id } = await params;
  const item = await prisma.recruitPost.findUnique({ where: { id }, select: { id: true } });
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });

  const form = await req.formData();
  const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (files.some((f) => f.size > MAX_BYTES)) return NextResponse.json({ error: "ไฟล์ใหญ่เกิน 100MB" }, { status: 413 });

  const last = await prisma.recruitAttachment.findFirst({ where: { recruitId: id }, orderBy: { order: "desc" }, select: { order: true } });
  let order = (last?.order ?? -1) + 1;

  await fs.mkdir(DIR, { recursive: true });
  const created = [];
  for (const file of files) {
    const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6) || "bin";
    const stored = `${randomUUID()}.${ext}`;
    await fs.writeFile(path.join(DIR, stored), Buffer.from(await file.arrayBuffer()));
    const attachment = await prisma.recruitAttachment.create({
      data: {
        recruitId: id,
        order: order++,
        url: `/api/recruit/file/${stored}`,
        name: file.name,
        isImage: IMAGE_EXT.has(ext),
        isVideo: VIDEO_EXT.has(ext),
        mimeType: file.type || null,
        size: file.size,
        createdById: session.user.id,
      },
    });
    created.push(attachment);
  }
  return NextResponse.json(created.length === 1 ? created[0] : created);
}
