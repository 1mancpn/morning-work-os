import Link from "next/link";
import { ExternalLink, Building, X } from "lucide-react";

const DEV_KEYWORDS = [
  "dev", "engineer", "developer", "frontend", "backend",
  "front-end", "back-end", "tech lead", "qa", "tester",
  "product manager", "designer",
];

export function isDevPosition(position: string | null | undefined): boolean {
  if (!position) return false;
  const p = position.toLowerCase();
  return DEV_KEYWORDS.some((k) => p.includes(k));
}

/**
 * Dashboard banner shown to users in dev/QA/PM positions who haven't connected
 * their personal Jira yet. Encourages them to set it up so daily tasks sync
 * automatically. Server component — no dismiss state (will hide once they
 * connect).
 */
export function JiraConnectBanner({
  show,
  position,
}: {
  show: boolean;
  position: string | null;
}) {
  if (!show) return null;

  return (
    <div className="rounded-xl border border-sky-500/20 bg-gradient-to-br from-sky-500/[0.08] via-sky-500/[0.03] to-transparent p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/10">
          <Building className="size-5 text-sky-600 dark:text-sky-300" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-semibold text-sky-700 dark:text-sky-100">
              เชื่อม Jira เพื่อดึงงานอัตโนมัติ
            </h3>
            {position && (
              <span className="text-[11px] text-sky-600 dark:text-sky-300/70">· {position}</span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            ระบบจะ sync งานที่ assign ให้คุณมาทุก 15 นาที — รวม
            attachments, comments, รูปภาพ ทำงานในที่เดียวไม่พลาด
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Link href="/settings#jira">
              <button className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-100 transition hover:bg-sky-500/25">
                เชื่อม Jira ตอนนี้ →
              </button>
            </Link>
            <a
              href="https://id.atlassian.com/manage-profile/security/api-tokens"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="size-3" /> สร้าง API token (ขั้นแรก)
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
