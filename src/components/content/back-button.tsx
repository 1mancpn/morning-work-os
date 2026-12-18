"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

// Goes back to wherever the user came from (list/kanban/calendar + filters), not a fixed route.
// Falls back to /content if there's no in-app history (e.g. opened via direct link).
export function ContentBackButton() {
  const router = useRouter();
  const back = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.back();
    else router.push("/content");
  };
  return (
    <button type="button" onClick={back} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
      <ArrowLeft className="size-4" /> กลับ
    </button>
  );
}
