"use client";

import Link from "next/link";
import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, RefreshCw, Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { regenerateLineCode } from "@/lib/actions/onboarding";
import { toast } from "sonner";
import { LINE_OA_ID, LINE_OA_NAME } from "@/lib/site-config";

const LINE_ADD_FRIEND_URL = `https://line.me/R/ti/p/${encodeURIComponent(LINE_OA_ID)}`;

export function LineLinkCard({ code, linked }: { code: string; linked: boolean }) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  const copyCode = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success("คัดลอกแล้ว");
    setTimeout(() => setCopied(false), 2000);
  };

  const regen = () => {
    start(async () => {
      await regenerateLineCode();
      toast.success("รหัสใหม่แล้ว");
      router.refresh();
    });
  };

  if (linked) {
    return (
      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4">
        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-300">
          <Check className="size-4" />
          <span className="font-medium">เชื่อม LINE สำเร็จ</span>
        </div>
        <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-200/70">คุณจะได้รับการแจ้งเตือนงานทาง LINE</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* LINE OA prominent card */}
      <Link href={LINE_ADD_FRIEND_URL} target="_blank" rel="noopener noreferrer">
        <div className="group flex items-center gap-3 rounded-xl border border-[#06C755]/30 bg-gradient-to-r from-[#06C755]/10 via-[#06C755]/5 to-transparent p-4 transition-colors hover:border-[#06C755]/50 hover:from-[#06C755]/15">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#06C755] text-foreground">
            <LineLogo />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground">LINE Official Account</div>
            <div className="truncate font-semibold text-foreground">{LINE_OA_NAME}</div>
            <div className="font-mono text-[11px] text-muted-foreground">{LINE_OA_ID}</div>
          </div>
          <Button size="sm" className="shrink-0 gap-1.5 bg-[#06C755] text-foreground hover:bg-[#05a847]">
            เพิ่มเพื่อน
            <ExternalLink className="size-3.5" />
          </Button>
        </div>
      </Link>

      {/* Instructions */}
      <ol className="space-y-1.5 pl-5 text-sm text-muted-foreground">
        <li className="list-decimal"><Link href={LINE_ADD_FRIEND_URL} target="_blank" className="text-[#06C755] hover:underline">เพิ่มเพื่อน LINE OA</Link> ตามปุ่มด้านบน</li>
        <li className="list-decimal">คัดลอกรหัส 6 หลักด้านล่าง แล้วส่งไปในแชต</li>
        <li className="list-decimal">รอข้อความยืนยัน — หน้านี้จะเปลี่ยนเป็น "เชื่อมสำเร็จ" อัตโนมัติ</li>
      </ol>

      {/* Code */}
      <div className="flex items-center gap-3 rounded-xl border border-tint/10 bg-tint/5 p-4">
        <div className="flex-1 text-center">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">รหัสของคุณ</div>
          <code className="font-mono text-3xl font-bold tracking-[0.25em] text-foreground">{code}</code>
        </div>
        <Button size="icon" variant="ghost" onClick={copyCode} className="shrink-0">
          {copied ? <Check className="size-4 text-emerald-600 dark:text-emerald-400" /> : <Copy className="size-4" />}
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={regen} disabled={pending} className="gap-1.5 border-tint/10 bg-tint/5">
          <RefreshCw className={`size-3.5 ${pending ? "animate-spin" : ""}`} /> สร้างรหัสใหม่
        </Button>
        <Button variant="ghost" size="sm" onClick={() => router.refresh()} className="text-xs text-muted-foreground">
          ตรวจสอบสถานะ
        </Button>
      </div>
    </div>
  );
}

function LineLogo() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.5 2 2 5.65 2 10.17c0 4.04 3.65 7.43 8.58 8.07.33.07.79.22.9.5.1.26.07.65.03.91l-.15.87c-.04.26-.2 1.01.88.55 1.08-.46 5.85-3.44 7.98-5.9C21.53 13.55 22 11.92 22 10.17 22 5.65 17.5 2 12 2zM8.05 12.6H6.4c-.24 0-.44-.2-.44-.44V8.87c0-.24.2-.44.44-.44s.44.2.44.44v2.85h1.21c.24 0 .44.2.44.44s-.2.44-.44.44zm2.13-.44c0 .24-.2.44-.44.44s-.44-.2-.44-.44V8.87c0-.24.2-.44.44-.44s.44.2.44.44v3.29zm4.07 0c0 .19-.12.36-.3.42-.05.02-.1.02-.14.02-.14 0-.27-.06-.35-.18l-1.69-2.3v2.04c0 .24-.2.44-.44.44s-.44-.2-.44-.44V8.87c0-.19.12-.36.3-.42.05-.02.1-.03.14-.03.14 0 .27.07.35.19l1.69 2.3V8.87c0-.24.2-.44.44-.44s.44.2.44.44v3.29zm2.87-2.07c.24 0 .44.2.44.44s-.2.44-.44.44h-1.21v.77h1.21c.24 0 .44.2.44.44s-.2.44-.44.44h-1.65c-.24 0-.44-.2-.44-.44V8.87c0-.24.2-.44.44-.44h1.65c.24 0 .44.2.44.44s-.2.44-.44.44h-1.21v.77h1.21z"/>
    </svg>
  );
}
