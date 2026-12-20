"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BookOpen, X } from "lucide-react";
import { dismissGuideBanner } from "@/lib/actions/dismiss";

export function GuideBannerClient() {
  const [pending, start] = useTransition();
  const router = useRouter();

  const dismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    start(async () => {
      await dismissGuideBanner();
      router.refresh();
    });
  };

  return (
    <div className="group relative flex items-center gap-3 rounded-xl border border-sky-500/30 bg-gradient-to-r from-sky-500/[0.06] to-transparent px-4 py-2.5 transition-colors hover:border-sky-500/50">
      <Link href="/guide" className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15">
          <BookOpen className="size-4 text-sky-600 dark:text-sky-300" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">ยังไม่คุ้นเคยกับระบบ? ดูคู่มือการใช้งาน</div>
          <div className="text-[10px] text-muted-foreground">ทุก feature · ทำไม · ใช้ยังไง · จำเป็นแค่ไหน</div>
        </div>
        <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
      <button
        onClick={dismiss}
        disabled={pending}
        title="ปิดถาวร"
        className="ml-1 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
