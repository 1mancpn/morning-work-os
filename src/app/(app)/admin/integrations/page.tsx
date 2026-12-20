import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TestIntegrationButton } from "@/components/admin/test-integration-button";
import {
  MessageSquare,
  Mail,
  Sparkles,
  ExternalLink,
  Webhook,
  Info,
  Users,
  User,
  Server,
} from "lucide-react";

type Kind = "google" | "line" | "gmail" | "lark" | "ai";

type IntegrationDef = {
  icon: React.ElementType;
  title: string;
  description: string;
  perUser: string | null; // null = pure server-wide. string = explanation of per-user part
  kind: Kind;
  vars: string[];
  docsUrl: string;
  docsLabel: string;
  settingsLink?: string; // link to /settings for personal config
};

export default async function IntegrationsPage() {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const envs = {
    google: !!process.env.AUTH_GOOGLE_ID && !!process.env.AUTH_GOOGLE_SECRET,
    line: !!process.env.LINE_CHANNEL_ACCESS_TOKEN && !!process.env.LINE_CHANNEL_SECRET,
    gmail: !!process.env.SMTP_HOST && !!process.env.SMTP_USER,
    lark: !!process.env.LARK_WEBHOOK_URL,
    ai: !!process.env.ANTHROPIC_API_KEY,
  };

  const defs: IntegrationDef[] = [
    {
      icon: Sparkles,
      title: "Google OAuth",
      description: "ระบบ login + พื้นฐานของ Gmail/Calendar",
      perUser: "หลัง login แต่ละคน จะได้ refresh token เก็บใน DB แยกรายคน → Inbox / Calendar ส่วนตัว",
      kind: "google",
      vars: ["AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET"],
      docsUrl: "https://console.cloud.google.com/apis/credentials",
      docsLabel: "Google Cloud Console",
      settingsLink: "/settings",
    },
    {
      icon: MessageSquare,
      title: "LINE Messaging API",
      description: "1 Bot สำหรับส่งแจ้งเตือน + รับคำสั่ง",
      perUser: "user แต่ละคนมา link ด้วยรหัส 6 หลัก → bot รู้ว่าส่งข้อความให้ใคร",
      kind: "line",
      vars: ["LINE_CHANNEL_ACCESS_TOKEN", "LINE_CHANNEL_SECRET"],
      docsUrl: "https://developers.line.biz/console",
      docsLabel: "LINE Developers Console",
      settingsLink: "/onboarding",
    },
    {
      icon: Mail,
      title: "Email (SMTP)",
      description: "ส่งอีเมลจากระบบ (approval, สรุปรายวัน)",
      perUser: null,
      kind: "gmail",
      vars: ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"],
      docsUrl: "https://support.google.com/accounts/answer/185833",
      docsLabel: "Gmail App Password",
    },
    {
      icon: Webhook,
      title: "Lark Webhook",
      description: "ส่ง notify เข้ากลุ่ม Lark บริษัท (ร่วม)",
      perUser: null,
      kind: "lark",
      vars: ["LARK_WEBHOOK_URL"],
      docsUrl: "https://www.larksuite.com/hc/en-US/articles/360048487736",
      docsLabel: "Lark Custom Bot",
    },
    {
      icon: Sparkles,
      title: "Anthropic Claude",
      description: "1 API key ใช้ทั้งองค์กร (AI Daily Briefing, prioritize)",
      perUser: null,
      kind: "ai",
      vars: ["ANTHROPIC_API_KEY"],
      docsUrl: "https://console.anthropic.com/settings/keys",
      docsLabel: "Anthropic Console",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="gear"
        title="Integrations"
        description="การเชื่อมต่อระดับองค์กร — ตั้งครั้งเดียว ใช้ได้ทุกคน"
      />

      {/* How it works banner */}
      <Card className="border-sky-500/20 bg-sky-500/[0.04]">
        <CardContent className="flex gap-3 p-4">
          <Info className="mt-0.5 size-5 shrink-0 text-sky-600 dark:text-sky-300" />
          <div className="space-y-2 text-sm">
            <p className="font-medium text-sky-700 dark:text-sky-100">หน้านี้คือ config ระดับ <span className="underline">องค์กร (server-wide)</span></p>
            <p className="text-sky-700 dark:text-sky-200/70">
              ตั้งครั้งเดียว ใช้ได้ทุกคน — แต่ข้อมูลที่ดึงมาจะ <strong>แยกรายบุคคล</strong> ตามบัญชีของแต่ละคน
              (เช่น Gmail/Calendar ใช้ OAuth token ของแต่ละคน, LINE bot ส่งแจ้งเตือนตาม lineUserId ที่ link ไว้)
            </p>
            <p className="text-sky-700 dark:text-sky-200/70">
              <span className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-300">
                <User className="size-3.5" /> การตั้งค่ารายบุคคล →
              </span>{" "}
              <Link href="/settings" className="underline hover:text-sky-700 dark:text-sky-100">
                ผู้ใช้ไปที่ /settings เพื่อเชื่อม LINE ส่วนตัวได้เอง
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2 py-1">
          <Server className="size-3" /> Server-wide
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-violet-700 dark:text-violet-200">
          <Users className="size-3" /> แยกรายคนอัตโนมัติ
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {defs.map((d) => (
          <IntegrationCard key={d.kind} def={d} configured={envs[d.kind]} />
        ))}
      </div>

      <Card className="border-tint/10 bg-tint/[0.02]">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">วิธีตั้งค่า (Server-side)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-sm text-muted-foreground">
          <p>1. แก้ไข <code className="rounded bg-tint/5 px-1.5 py-0.5 font-mono text-xs text-foreground">.env</code> บนเครื่องที่รันแอป</p>
          <p>2. <code className="rounded bg-tint/5 px-1.5 py-0.5 font-mono text-xs text-foreground">docker compose up -d</code> (reload)</p>
          <p>3. กลับมาที่หน้านี้ กดปุ่ม Test เพื่อตรวจการเชื่อมต่อ</p>
        </CardContent>
      </Card>
    </div>
  );
}

function IntegrationCard({ def, configured }: { def: IntegrationDef; configured: boolean }) {
  const Icon = def.icon;
  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardContent className="space-y-4 p-5">
        <div className="flex gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-tint/10 bg-tint/5">
            <Icon className="size-5 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{def.title}</h3>
              {configured ? (
                <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 dark:text-emerald-300">
                  Connected
                </Badge>
              ) : (
                <Badge variant="outline" className="border-zinc-500/30 bg-zinc-500/10 text-[10px] text-muted-foreground">
                  Not set
                </Badge>
              )}
              <Badge variant="outline" className="border-tint/10 bg-tint/5 text-[10px]">
                <Server className="mr-1 size-2.5" /> Server
              </Badge>
              {def.perUser && (
                <Badge variant="outline" className="border-violet-500/30 bg-violet-500/10 text-[10px] text-violet-700 dark:text-violet-200">
                  <Users className="mr-1 size-2.5" /> แยกรายคนอัตโนมัติ
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{def.description}</p>
          </div>
        </div>

        {def.perUser && (
          <div className="flex gap-2 rounded-lg border border-violet-500/20 bg-violet-500/[0.05] p-3">
            <User className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-300" />
            <p className="text-xs text-violet-700 dark:text-violet-100/80">{def.perUser}</p>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="text-[11px] text-muted-foreground">Env vars (ตั้งบน server)</div>
          <div className="flex flex-wrap gap-1.5">
            {def.vars.map((v) => (
              <code key={v} className="rounded border border-tint/10 bg-tint/5 px-2 py-0.5 font-mono text-xs text-muted-foreground">
                {v}
              </code>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a href={def.docsUrl} target="_blank" rel="noopener noreferrer" className="flex-1">
            <Button variant="outline" size="sm" className="w-full gap-1.5 border-tint/10 bg-tint/5 text-xs">
              <ExternalLink className="size-3" /> {def.docsLabel}
            </Button>
          </a>
          {def.settingsLink && (
            <Link href={def.settingsLink}>
              <Button variant="outline" size="sm" className="gap-1.5 border-violet-500/20 bg-violet-500/5 text-xs text-violet-700 dark:text-violet-200 hover:bg-violet-500/10">
                <User className="size-3" /> Personal
              </Button>
            </Link>
          )}
          {configured && def.kind !== "google" && <TestIntegrationButton kind={def.kind} />}
        </div>
      </CardContent>
    </Card>
  );
}
