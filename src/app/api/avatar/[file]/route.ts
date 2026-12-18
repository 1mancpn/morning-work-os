import type { NextRequest } from "next/server";
import { serveUpload } from "@/lib/serve-upload";

const AVATAR_DIR = "/app/uploads/avatars";

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export async function GET(req: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return serveUpload({
    dir: AVATAR_DIR,
    file,
    mime: MIME,
    nameRe: /^[a-zA-Z0-9_-]+\.[a-zA-Z]{3,4}$/,
    requireSession: false,
    allowUnknown: false,
    cacheControl: "public, max-age=86400, must-revalidate",
    req,
  });
}
