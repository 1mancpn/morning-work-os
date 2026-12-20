"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

// Goes back to wherever the user came from (board, list, project…), falling back
// to /tasks if there's no in-app history.
export function BackButton({ fallback = "/tasks", label = "ย้อนกลับ" }: { fallback?: string; label?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
      className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
    >
      <ChevronLeft className="size-4" /> {label}
    </button>
  );
}
