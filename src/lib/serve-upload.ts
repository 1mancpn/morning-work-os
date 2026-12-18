import { promises as fs } from "node:fs";
import path from "node:path";
import { auth } from "@/lib/auth";

/**
 * Shared GET handler for files under /app/uploads.
 *
 * - `requireSession`: only APPROVED + active users get the bytes (401 otherwise).
 *   Images/logos/avatars stay public because guest share pages embed them;
 *   their names are random UUIDs (avatars: user id).
 * - Every response is `nosniff` and carries a sandbox CSP, so an uploaded SVG
 *   or text file opened directly cannot run script on our origin.
 * - Types a browser could render as active content (svg, html, xml) are sent
 *   as attachments when opened directly as documents.
 */
const ACTIVE_TYPES = new Set(["svg", "html", "htm", "xml", "xhtml"]);

export async function serveUpload(opts: {
  dir: string;
  file: string;
  mime: Record<string, string>;
  nameRe: RegExp;
  requireSession: boolean;
  allowUnknown?: boolean;
  cacheControl: string;
  req?: Request;
}) {
  if (opts.requireSession) {
    const session = await auth();
    if (!session?.user?.id || session.user.status !== "APPROVED" || !session.user.active) {
      return new Response("Unauthorized", { status: 401, headers: { "cache-control": "no-store" } });
    }
  }
  if (!opts.nameRe.test(opts.file)) return new Response("Bad request", { status: 400 });
  const ext = opts.file.split(".").pop()!.toLowerCase();
  const contentType = opts.mime[ext] ?? (opts.allowUnknown ? "application/octet-stream" : undefined);
  if (!contentType) return new Response("Bad request", { status: 400 });

  try {
    const buf = await fs.readFile(path.join(opts.dir, path.basename(opts.file)));
    const headers: Record<string, string> = {
      "content-type": contentType,
      "cache-control": opts.cacheControl,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; media-src 'self'; sandbox",
    };
    // An <img> load sends `Sec-Fetch-Dest: image`; a direct visit sends `document`.
    const dest = opts.req?.headers.get("sec-fetch-dest");
    if (ACTIVE_TYPES.has(ext) && dest !== "image") {
      headers["content-disposition"] = `attachment; filename="${opts.file}"`;
    }
    return new Response(new Uint8Array(buf), { headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
