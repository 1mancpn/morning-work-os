import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { syncDirectoryPhotos } from "@/lib/integrations/google-directory";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (session.user.role !== "ADMIN" && session.user.role !== "CEO") {
    return new Response("Forbidden", { status: 403 });
  }

  const account = await prisma.account.findFirst({
    where: { userId: session.user.id, provider: "google" },
    select: { access_token: true, refresh_token: true, expires_at: true },
  });
  if (!account?.access_token) {
    return new Response("No Google access token — sign in with Google first", { status: 400 });
  }

  let token = account.access_token;
  const now = Math.floor(Date.now() / 1000);
  if (account.expires_at && account.expires_at <= now && account.refresh_token) {
    const refresh = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: account.refresh_token,
        client_id: process.env.AUTH_GOOGLE_ID ?? "",
        client_secret: process.env.AUTH_GOOGLE_SECRET ?? "",
      }),
    });
    if (refresh.ok) {
      const j = (await refresh.json()) as { access_token: string; expires_in: number };
      token = j.access_token;
      await prisma.account.updateMany({
        where: { userId: session.user.id, provider: "google" },
        data: {
          access_token: j.access_token,
          expires_at: now + j.expires_in,
        },
      });
    }
  }

  const result = await syncDirectoryPhotos(token);
  return Response.json(result);
}
