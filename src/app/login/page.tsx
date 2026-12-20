import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn, auth } from "@/lib/auth";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/site-config";
import { Button } from "@/components/ui/button";
import { Emoji } from "@/components/common/emoji";
import { InAppBrowserBanner } from "@/components/layout/in-app-browser-banner";
import { LineQuickLogin } from "@/components/auth/line-quick-login";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const session = await auth();
  const params = await searchParams;
  // Only same-site paths ("/x", not "//evil.com" or "https://…") as the return target.
  const cb = params.callbackUrl;
  const safeCallback = cb && cb.startsWith("/") && !cb.startsWith("//") && !cb.startsWith("/\\") ? cb : "/dashboard";
  // A disabled account still has a session: show the message instead of bouncing
  // back to /dashboard (which would send it here again).
  if (session?.user && (session.user.active || session.user.status !== "APPROVED")) redirect(safeCallback);

  const googleConfigured = !!process.env.AUTH_GOOGLE_ID && !!process.env.AUTH_GOOGLE_SECRET;

  const errorMessages: Record<string, string> = {
    OAuthAccountNotLinked: "บัญชีนี้ถูกผูกกับวิธี login อื่น — ใช้วิธีเดิม",
    OAuthCallback: "ล็อกอิน Google ล้มเหลว — ลองใหม่",
    Configuration: "ระบบ Google OAuth ยังไม่ได้ตั้งค่า",
    AccessDenied: `เฉพาะอีเมล @${ALLOWED_EMAIL_DOMAIN} เท่านั้น — กรุณาใช้บัญชี Workspace ของบริษัท`,
    AccountDisabled: "บัญชีนี้ถูกปิดใช้งาน — ติดต่อผู้ดูแลระบบ",
  };
  const errorMsg = params.error ? (errorMessages[params.error] ?? `ล็อกอินล้มเหลว: ${params.error}`) : null;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[500px] bg-[radial-gradient(ellipse_at_top,_oklch(1_0_0_/_8%)_0%,_transparent_60%)]" />

      <div className="relative w-full max-w-sm animate-fade-up">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex items-center gap-2">
            <img src="/logo-sun.png" alt="Morning Standup" className="size-14" />
          </Link>
          <h1 className="mt-6 flex items-center justify-center gap-2 text-2xl font-semibold tracking-tight">
            ยินดีต้อนรับ <Emoji name="wave" size={28} />
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">Morning Standup · Codelabs Tech</p>
        </div>

        <div className="rounded-xl border border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent p-6">
          <InAppBrowserBanner />
          {errorMsg && (
            <div className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: params.callbackUrl ?? "/dashboard" });
            }}
          >
            <Button
              type="submit"
              className="w-full gap-2"
              size="lg"
              disabled={!googleConfigured}
              title={googleConfigured ? undefined : "รอ admin ตั้งค่า Google OAuth"}
            >
              <GoogleIcon />
              {googleConfigured ? "เข้าสู่ระบบด้วย Google" : "Google (ยังไม่เปิดใช้)"}
            </Button>
          </form>

          {!googleConfigured && (
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Admin ต้องตั้ง <code className="rounded bg-tint/5 px-1 font-mono">AUTH_GOOGLE_ID/SECRET</code> ก่อนใช้ Google Login
            </p>
          )}

          <LineQuickLogin
            liffId={process.env.NEXT_PUBLIC_LIFF_ID}
            callbackUrl={params.callbackUrl ?? "/dashboard"}
          />
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          <Link href="/" className="hover:text-muted-foreground">← กลับหน้าหลัก</Link>
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24">
      <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}
