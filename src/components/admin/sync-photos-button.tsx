"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

type Result = {
  total: number;
  updated: string[];
  skippedNoPhoto: string[];
  errors: { email: string; error: string }[];
};

export function SyncPhotosButton() {
  const [pending, startTransition] = useTransition();
  const [last, setLast] = useState<string | null>(null);

  const onClick = () => {
    setLast(null);
    startTransition(async () => {
      try {
        const r = await fetch("/api/admin/sync-google-photos", { method: "POST" });
        if (!r.ok) {
          setLast(`error: ${r.status} ${await r.text().catch(() => "")}`);
          return;
        }
        const j = (await r.json()) as Result;
        setLast(
          `อัพเดต ${j.updated.length}/${j.total} คน · ไม่มีรูป ${j.skippedNoPhoto.length} · error ${j.errors.length}`,
        );
        // Refresh the page to show new photos
        if (j.updated.length > 0) setTimeout(() => location.reload(), 1500);
      } catch (e) {
        setLast(`error: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  };

  return (
    <div className="flex items-center gap-3">
      <Button onClick={onClick} disabled={pending} variant="outline" size="sm">
        <RefreshCw className={pending ? "size-4 animate-spin" : "size-4"} />
        {pending ? "กำลัง sync..." : "Sync รูปจาก Google"}
      </Button>
      {last && <span className="text-xs text-muted-foreground">{last}</span>}
    </div>
  );
}
