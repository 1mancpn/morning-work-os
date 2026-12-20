"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { dismissWeeklyStatus } from "@/lib/actions/dismiss";

export function WeeklyStatusDismissButton({ forced = false }: { forced?: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();

  // When the weekly report is mandatory and still missing, the card can't be dismissed.
  if (forced) return null;

  const dismiss = () => {
    start(async () => {
      await dismissWeeklyStatus();
      router.refresh();
    });
  };

  return (
    <button
      onClick={dismiss}
      disabled={pending}
      title="ปิด (จะขึ้นใหม่ทุกจันทร์+ศุกร์เช้า)"
      className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
    >
      <X className="size-3.5" />
    </button>
  );
}
