"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Zap } from "lucide-react";
import { toast } from "sonner";

export function TestIntegrationButton({ kind }: { kind: string }) {
  const [pending, start] = useTransition();

  const run = () => {
    start(async () => {
      try {
        const res = await fetch(`/api/admin/test/${kind}`, { method: "POST" });
        const data = await res.json();
        if (res.ok) toast.success(data.message ?? "เชื่อมต่อสำเร็จ");
        else toast.error(data.error ?? `เชื่อมต่อล้มเหลว (${res.status})`);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Network error");
      }
    });
  };

  return (
    <Button size="sm" variant="outline" onClick={run} disabled={pending} className="gap-1.5 border-tint/10 bg-tint/5 text-xs">
      <Zap className="size-3" /> {pending ? "..." : "Test"}
    </Button>
  );
}
