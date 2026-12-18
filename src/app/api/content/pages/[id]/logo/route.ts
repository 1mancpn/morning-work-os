import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOGO_DIR = "/app/uploads/content-logos";
const MAX_BYTES = 5 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const page = await prisma.contentPage.findUnique({ where: { id }, select: { id: true } });
  if (!page) return NextResponse.json({ error: "not found" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "no file" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "ไฟล์ใหญ่เกิน 5MB" }, { status: 413 });
  const ext = EXT[file.type];
  if (!ext) return NextResponse.json({ error: "รองรับ PNG/JPG/WEBP/SVG เท่านั้น" }, { status: 400 });

  await fs.mkdir(LOGO_DIR, { recursive: true });
  const filename = `${id}.${ext}`;
  await fs.writeFile(path.join(LOGO_DIR, filename), Buffer.from(await file.arrayBuffer()));
  const logoUrl = `/api/content/logo/${filename}?v=${Date.now()}`;
  await prisma.contentPage.update({ where: { id }, data: { logoUrl } });

  revalidatePath("/content/channels");
  return NextResponse.json({ logoUrl });
}
