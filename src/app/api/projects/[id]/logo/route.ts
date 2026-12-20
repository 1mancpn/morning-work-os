import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOGO_DIR = "/app/uploads/project-logos";
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || !["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id }, select: { id: true } });
  if (!project) return NextResponse.json({ error: "not found" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "no file" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "ไฟล์ใหญ่เกิน 5MB" }, { status: 413 });
  }
  const ext = EXT[file.type];
  if (!ext) return NextResponse.json({ error: "รองรับ PNG/JPG/WEBP/SVG เท่านั้น" }, { status: 400 });

  await fs.mkdir(LOGO_DIR, { recursive: true });
  const filename = `${id}.${ext}`;
  await fs.writeFile(path.join(LOGO_DIR, filename), Buffer.from(await file.arrayBuffer()));

  // Cache-bust with a version query so an overwritten logo refreshes everywhere.
  const logoUrl = `/api/projects/logo/${filename}?v=${Date.now()}`;
  await prisma.project.update({ where: { id }, data: { logoUrl } });

  revalidatePath("/admin/projects");
  revalidatePath("/projects");
  revalidatePath(`/projects`);
  return NextResponse.json({ logoUrl });
}
