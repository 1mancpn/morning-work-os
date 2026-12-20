import { NextResponse } from "next/server";
import { promises as fs, createReadStream, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

async function authorize(id: string) {
  const session = await auth();
  if (!session?.user) return { error: "unauthorized", status: 401 as const };

  const attachment = await prisma.taskAttachment.findUnique({
    where: { id },
    include: { task: { select: { assigneeId: true, creatorId: true } } },
  });
  if (!attachment) return { error: "not found", status: 404 as const };

  const isOwner =
    attachment.task.assigneeId === session.user.id ||
    attachment.task.creatorId === session.user.id;
  const isAdmin = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);
  if (!isOwner && !isAdmin) return { error: "forbidden", status: 403 as const };

  return { attachment, session };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await authorize(id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  const { attachment } = result;

  const mime = attachment.mimeType ?? "application/octet-stream";
  const disposition = `inline; filename="${encodeURIComponent(attachment.filename)}"`;

  // Manual upload — stream from local disk
  if (attachment.source === "MANUAL") {
    const localPath = path.join(UPLOADS_DIR, attachment.contentUrl);
    try {
      const stat = statSync(localPath);
      const stream = createReadStream(localPath);
      const body = Readable.toWeb(stream) as unknown as ReadableStream;
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": mime,
          "Content-Length": String(stat.size),
          "Cache-Control": "private, max-age=86400",
          "Content-Disposition": disposition,
        },
      });
    } catch {
      return NextResponse.json({ error: "file missing" }, { status: 410 });
    }
  }

  // Jira — proxy with user's credentials
  const user = await prisma.user.findUnique({
    where: { id: attachment.task.assigneeId },
    select: { jiraEmail: true, jiraToken: true },
  });
  if (!user?.jiraEmail || !user.jiraToken) {
    return NextResponse.json({ error: "jira not connected" }, { status: 409 });
  }
  const token = decrypt(user.jiraToken);
  const auth64 = Buffer.from(`${user.jiraEmail}:${token}`).toString("base64");
  const upstream = await fetch(attachment.contentUrl, {
    headers: { Authorization: `Basic ${auth64}` },
    redirect: "follow",
  });
  if (!upstream.ok) {
    return NextResponse.json({ error: `upstream ${upstream.status}` }, { status: 502 });
  }
  const headers = new Headers();
  headers.set("Content-Type", upstream.headers.get("content-type") ?? mime);
  const len = upstream.headers.get("content-length");
  if (len) headers.set("Content-Length", len);
  headers.set("Cache-Control", "private, max-age=86400");
  headers.set("Content-Disposition", disposition);
  return new Response(upstream.body, { status: 200, headers });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const result = await authorize(id);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
  const { attachment } = result;

  // Only manual attachments can be deleted — Jira ones are synced, not ours to delete
  if (attachment.source !== "MANUAL") {
    return NextResponse.json({ error: "cannot delete non-manual attachment" }, { status: 400 });
  }

  await prisma.taskAttachment.delete({ where: { id } });
  try {
    await fs.unlink(path.join(UPLOADS_DIR, attachment.contentUrl));
  } catch {
    // ignore — file may already be gone
  }
  revalidatePath(`/tasks/${attachment.taskId}`);
  return NextResponse.json({ ok: true });
}
