import type { NextRequest } from "next/server";
import { serveUpload } from "@/lib/serve-upload";

export const runtime = "nodejs";

const LOGO_DIR = "/app/uploads/project-logos";

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
};

export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return serveUpload({
    dir: LOGO_DIR,
    file,
    mime: MIME,
    nameRe: /^[a-zA-Z0-9_-]+\.[a-zA-Z]{3,4}$/,
    requireSession: false,
    allowUnknown: false,
    cacheControl: "public, max-age=86400, must-revalidate",
    req,
  });
}
