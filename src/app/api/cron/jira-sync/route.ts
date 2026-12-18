import { NextResponse } from "next/server";

export const maxDuration = 300;

// Jira integration disabled — building an in-house task system.
// This endpoint is kept (host crontab + bookmarks may still hit it) but is a
// no-op: it pulls no Jira data. Re-enable by restoring the sync loop from git.
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET ?? process.env.AUTH_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ disabled: true, users: 0, totalSynced: 0, results: [] });
}
