// Deployment settings. Every company-specific value (domain, people, LINE OA,
// office) comes from env, so the code itself holds no organisation data.
// See .env.example. NEXT_PUBLIC_* values are inlined at build time and are
// also readable in the browser, so keep only non-secret values there.

const list = (v?: string) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

/** Public base URL of this app, without a trailing slash. */
export const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.APP_URL ||
  process.env.AUTH_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

/** Host part only, used in short "→ host/path" links inside LINE messages. */
export const APP_HOST = APP_URL.replace(/^https?:\/\//, "");

/** Name shown in the UI and e-mails. */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Morning";

/** Only Google accounts of this Workspace domain may sign in (e.g. "example.com"). */
export const ALLOWED_EMAIL_DOMAIN = (process.env.NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN || "example.com").toLowerCase();

/** HR mailboxes that may see and act on HR-only threads (comma-separated). */
export const HR_EMAILS = new Set(list(process.env.NEXT_PUBLIC_HR_EMAILS));
export const isHrEmail = (email?: string | null) => !!email && HR_EMAILS.has(email.toLowerCase());

/** Extra people (besides CEO) who can use the CRM (comma-separated e-mails). */
export const CRM_EMAILS = new Set(list(process.env.CRM_ALLOWED_EMAILS));

/** Synthetic e-mail domain the intern app gives LINE-only accounts. */
export const INTERN_LINE_EMAIL_DOMAIN = (process.env.INTERN_LINE_EMAIL_DOMAIN || "line.intern.example.com").toLowerCase();

/** Base URL of the separate intern app (used in its approval message). */
export const INTERN_APP_URL = (process.env.INTERN_APP_URL || APP_URL).replace(/\/+$/, "");

/** LINE Official Account that employees add as a friend to link their account. */
export const LINE_OA_ID = process.env.NEXT_PUBLIC_LINE_OA_ID || "";
export const LINE_OA_NAME = process.env.NEXT_PUBLIC_LINE_OA_NAME || "LINE Official Account";

/** Example Jira site shown in the Jira settings form. */
export const JIRA_SITE_EXAMPLE = process.env.NEXT_PUBLIC_JIRA_SITE || "your-team.atlassian.net";
