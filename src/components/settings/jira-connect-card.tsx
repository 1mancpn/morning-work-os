"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building, ExternalLink, RefreshCw, Unlink, HelpCircle, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { connectJira, disconnectJira, syncMyJira } from "@/lib/actions/personal-integrations";
import { toast } from "sonner";
import { formatThaiDate } from "@/lib/utils";
import { ALLOWED_EMAIL_DOMAIN, JIRA_SITE_EXAMPLE } from "@/lib/site-config";

function relativeTimeTh(date: Date): string {
  const diff = Date.now() - date.getTime();
  const sec = Math.max(0, Math.floor(diff / 1000));
  if (sec < 60) return "เพิ่งนี้";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ชม. ที่แล้ว`;
  const d = Math.floor(hr / 24);
  if (d < 30) return `${d} วันที่แล้ว`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} เดือนที่แล้ว`;
  return `${Math.floor(mo / 12)} ปีที่แล้ว`;
}

export function JiraConnectCard({
  connected,
  host,
  email,
  linkedAt,
  syncedAt,
}: {
  connected: boolean;
  host: string | null;
  email: string | null;
  linkedAt: Date | null;
  syncedAt: Date | null;
}) {
  const [open, setOpen] = useState(!connected);
  const [helpOpen, setHelpOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const onConnect = (fd: FormData) => {
    start(async () => {
      try {
        await connectJira({ host: fd.get("host"), email: fd.get("email"), token: fd.get("token") });
        toast.success("เชื่อม Jira สำเร็จ");
        setOpen(false);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const onDisconnect = () => {
    if (!confirm("ยกเลิกการเชื่อม Jira?")) return;
    start(async () => {
      await disconnectJira();
      toast.success("ยกเลิกการเชื่อมแล้ว");
      setOpen(true);
    });
  };

  const onSync = () => {
    start(async () => {
      try {
        const r = await syncMyJira();
        toast.success(`ดึงแล้ว ${r.synced} งาน`);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Building className="size-4" /> Jira
          </span>
          {connected ? (
            <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">Connected</Badge>
          ) : (
            <Badge variant="outline" className="border-zinc-500/30 bg-zinc-500/10 text-muted-foreground">Not linked</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {connected ? (
          <>
            <div className="space-y-2 rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="w-16 shrink-0 text-xs">Host</span>
                <span className="font-mono text-foreground">{host}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="w-16 shrink-0 text-xs">Email</span>
                <span className="text-foreground">{email}</span>
              </div>
              {linkedAt && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <span className="w-16 shrink-0 text-xs">เชื่อมเมื่อ</span>
                  <span className="text-foreground">{formatThaiDate(linkedAt)}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-muted-foreground">
                <span className="w-16 shrink-0 text-xs">Sync ล่าสุด</span>
                {syncedAt ? (
                  <span className="text-foreground">
                    {relativeTimeTh(syncedAt)}
                    <span className="ml-1.5 text-xs text-muted-foreground">
                      · {formatThaiDate(syncedAt)}
                    </span>
                  </span>
                ) : (
                  <span className="italic text-muted-foreground">ยังไม่ sync</span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={onSync} disabled={pending} size="sm" className="gap-1.5">
                <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} /> Sync งานของฉัน
              </Button>
              <Button onClick={onDisconnect} variant="outline" size="sm" className="gap-1.5 border-red-500/30 bg-red-500/5 text-red-600 dark:text-red-300">
                <Unlink className="size-4" /> ยกเลิก
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              เชื่อม Jira ส่วนตัวเพื่อดึงงานที่ assign ให้คุณมายังระบบอัตโนมัติ — รวม attachments / comments / images
            </p>
            {!open ? (
              <Button onClick={() => setOpen(true)} size="sm">เชื่อม Jira</Button>
            ) : (
              <form action={onConnect} className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Jira Host</Label>
                  <Input
                    name="host"
                    required
                    placeholder={JIRA_SITE_EXAMPLE}
                    className="font-mono"
                    defaultValue={JIRA_SITE_EXAMPLE}
                  />
                  <p className="text-[11px] text-muted-foreground">URL workspace Jira (ไม่ต้องใส่ https://)</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input name="email" type="email" required placeholder={`you@${ALLOWED_EMAIL_DOMAIN}`} />
                  <p className="text-[11px] text-muted-foreground">อีเมลที่ใช้ login Jira</p>
                </div>
                <div className="space-y-1.5">
                  <Label>API Token</Label>
                  <Input name="token" type="password" required placeholder="••••••••••••" />
                  <a
                    href="https://id.atlassian.com/manage-profile/security/api-tokens"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-300 hover:text-amber-700 dark:text-amber-200"
                  >
                    <ExternalLink className="size-3" /> สร้าง API token ที่ Atlassian
                  </a>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={pending}>{pending ? "กำลังตรวจสอบ..." : "เชื่อม"}</Button>
                </div>
              </form>
            )}
          </>
        )}

        {/* How to connect — always available */}
        <div className="rounded-lg border border-tint/5 bg-tint/[0.02]">
          <button
            type="button"
            onClick={() => setHelpOpen((v) => !v)}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-muted-foreground transition hover:text-foreground"
          >
            <HelpCircle className="size-3.5" />
            <span className="flex-1">วิธีเชื่อม Jira (4 ขั้นตอน)</span>
            <ChevronDown
              className={`size-3.5 transition-transform ${helpOpen ? "rotate-180" : ""}`}
            />
          </button>
          {helpOpen && (
            <div className="border-t border-tint/5 px-4 py-3 text-xs text-muted-foreground">
              <ol className="space-y-2.5">
                <li className="flex gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                    1
                  </span>
                  <div className="flex-1">
                    <div>
                      ไปสร้าง API token —{" "}
                      <a
                        href="https://id.atlassian.com/manage-profile/security/api-tokens"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 hover:underline"
                      >
                        id.atlassian.com/manage-profile/security/api-tokens
                        <ExternalLink className="size-2.5" />
                      </a>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      ต้อง login ด้วย email Atlassian ของคุณก่อน
                    </div>
                  </div>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                    2
                  </span>
                  <div className="flex-1">
                    กด <span className="font-mono text-amber-700 dark:text-amber-200">Create API token</span> →
                    ตั้งชื่อ <span className="font-mono">Morning App</span> → กด Create →
                    <span className="text-amber-700 dark:text-amber-200"> คัดลอก token</span> (16+ ตัวอักษร) เก็บไว้
                  </div>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                    3
                  </span>
                  <div className="flex-1">
                    กลับมาที่หน้านี้ — กรอก:
                    <ul className="mt-1 ml-4 list-disc space-y-0.5 text-[11px] text-muted-foreground">
                      <li>
                        <span className="font-mono text-foreground">Host</span>:
                        ชื่อ workspace เช่น{" "}
                        <span className="font-mono text-amber-700 dark:text-amber-200">{JIRA_SITE_EXAMPLE}</span>
                      </li>
                      <li>
                        <span className="font-mono text-foreground">Email</span>: อีเมลที่ใช้ login Jira
                      </li>
                      <li>
                        <span className="font-mono text-foreground">API Token</span>: paste token จากขั้น 2
                      </li>
                    </ul>
                  </div>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                    4
                  </span>
                  <div className="flex-1">
                    กด <span className="font-mono text-emerald-700 dark:text-emerald-200">เชื่อม</span> — ระบบจะดึง task
                    ที่ assign ให้คุณมาทุก 15 นาที (รวมรูป/วิดีโอ/comments)
                  </div>
                </li>
              </ol>
              <div className="mt-3 rounded border border-border/40 bg-muted/30 p-2 text-[11px] text-muted-foreground">
                💡 Token เก็บใน DB แบบ encrypted · ไม่ส่งให้คนอื่น · ลบได้ตลอดด้วยปุ่ม "ยกเลิก"
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
