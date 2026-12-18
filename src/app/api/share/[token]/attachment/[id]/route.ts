import { NextResponse } from "next/server";
import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

// Public, token-gated attachment serving for the share pages. A guest with a valid
// share link can load images attached to the task (or its comments) WITHOUT logging in
// — the share token is the credential. Scope is enforced exactly like the share itself:
// a single-card share only exposes its one task; a board share exposes its project.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;

  const share = await prisma.projectShare.findUnique({
    where: { token },
    select: { revokedAt: true, projectId: true, taskId: true },
  });
  if (!share || share.revokedAt) return NextResponse.json({ error: "invalid link" }, { status: 404 });

  const att = await prisma.taskAttachment.findUnique({
    where: { id },
    select: { source: true, contentUrl: true, mimeType: true, filename: true, taskId: true, task: { select: { projectId: true } } },
  });
  if (!att) return NextResponse.json({ error: "not found" }, { status: 404 });

  // Scope: card-share → must be the shared task; board-share → must be in the shared project.
  const inScope = share.taskId ? att.taskId === share.taskId : att.task?.projectId === share.projectId;
  if (!inScope) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  // Only locally-stored manual uploads are served to guests (no Jira proxy for the public).
  if (att.source !== "MANUAL") return NextResponse.json({ error: "unavailable" }, { status: 404 });

  const localPath = path.join(UPLOADS_DIR, att.contentUrl);
  try {
    const stat = statSync(localPath);
    const stream = createReadStream(localPath);
    const body = Readable.toWeb(stream) as unknown as ReadableStream;
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": att.mimeType ?? "application/octet-stream",
        "Content-Length": String(stat.size),
        "Cache-Control": "private, max-age=86400",
        "Content-Disposition": `inline; filename="${encodeURIComponent(att.filename)}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "file missing" }, { status: 410 });
  }
}
