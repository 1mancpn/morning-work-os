import { NextResponse } from "next/server";
import { getAdminAccessToken, syncDirectoryPhotos } from "@/lib/integrations/google-directory";

export const maxDuration = 120;

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const token = await getAdminAccessToken();
  if (!token) {
    return NextResponse.json(
      { error: "no admin token — a CEO/ADMIN must sign in with Google directory scope at least once" },
      { status: 412 },
    );
  }

  const result = await syncDirectoryPhotos(token);
  console.log(
    `[cron sync-google-photos] updated=${result.updated.length} noPhoto=${result.skippedNoPhoto.length} errors=${result.errors.length}`,
  );
  return NextResponse.json(result);
}
