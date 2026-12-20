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

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const item = await prisma.contentItem.findUnique({ where: { id }, select: { id: true } });
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });

  const form = await req.formData();
  // accept one ("file") or many ("file" repeated) — a multi-file draft upload = ONE version (a set).
  const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (files.some((f) => f.size > MAX_BYTES)) return NextResponse.json({ error: "ไฟล์ใหญ่เกิน 100MB" }, { status: 413 });

  // kind: "file" (default) | "draft" — a draft upload batch shares one incrementing version number.
  const kind = form.get("kind") === "draft" ? "draft" : "file";

  let version: number | null = null;
  let baseOrder = 0;
  if (kind === "draft") {
    const vParam = form.get("version");
    if (vParam != null && String(vParam) !== "") {
      // adding files into an existing version
      version = parseInt(String(vParam), 10);
      const lastOrd = await prisma.contentAttachment.findFirst({ where: { contentItemId: id, kind: "draft", version }, orderBy: { order: "desc" }, select: { order: true } });
      baseOrder = lastOrd ? lastOrd.order + 1 : 0;
    } else {
      const last = await prisma.contentAttachment.findFirst({ where: { contentItemId: id, kind: "draft" }, orderBy: { version: "desc" }, select: { version: true } });
      version = (last?.version ?? 0) + 1;
    }
  }

  await fs.mkdir(DIR, { recursive: true });
  const created = [];
  let i = 0;
  for (const file of files) {
    const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6) || "bin";
    const stored = `${randomUUID()}.${ext}`;
    await fs.writeFile(path.join(DIR, stored), Buffer.from(await file.arrayBuffer()));
    const attachment = await prisma.contentAttachment.create({
      data: {
        contentItemId: id,
        kind,
        version,
        order: baseOrder + i,
        url: `/api/content/file/${stored}`,
        name: file.name,
        isImage: IMAGE_EXT.has(ext),
        isVideo: VIDEO_EXT.has(ext),
        mimeType: file.type || null,
        size: file.size,
        createdById: session.user.id,
      },
    });
    created.push(attachment);
    i++;
  }
  // single-file callers (editor/attachments) expect one object; batch callers get an array.
  return NextResponse.json(created.length === 1 ? created[0] : created);
}
