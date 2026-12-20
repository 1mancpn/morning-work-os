import type { NextRequest } from "next/server";
import { serveUpload } from "@/lib/serve-upload";

export const runtime = "nodejs";

const DIR = "/app/uploads/project-images";
const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
};

export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return serveUpload({
    dir: DIR,
    file,
    mime: MIME,
    nameRe: /^[a-zA-Z0-9_-]+\.[a-zA-Z]{3,4}$/,
    requireSession: false,
    allowUnknown: false,
    cacheControl: "public, max-age=86400, must-revalidate",
    req,
  });
}
