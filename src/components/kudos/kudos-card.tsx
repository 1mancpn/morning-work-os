"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatThaiDate, cn } from "@/lib/utils";
import { PartyPopper } from "lucide-react";

type KudosItem = {
  id: string;
  message: string;
  emoji: string | null;
  createdAt: string | Date;
  sender?: { id: string; name: string | null; image: string | null } | null;
  recipient?: { id: string; name: string | null; image: string | null } | null;
};

export function KudosCard({
  received,
  sent,
}: {
  received: KudosItem[];
  sent?: KudosItem[];
}) {
  const [tab, setTab] = useState<"received" | "sent">("received");
  const hasSent = sent !== undefined;

  return (
    <Card className="border-tint/10 bg-gradient-to-br from-amber-500/[0.05] via-tint/[0.02] to-transparent">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <PartyPopper className="size-4 text-amber-600 dark:text-amber-300" /> ชื่นชม
          </h3>
          {hasSent && (
            <div className="flex rounded-md border border-tint/10 p-0.5">
              <button
                onClick={() => setTab("received")}
                className={cn(
                  "rounded px-2.5 py-0.5 text-[11px] transition",
                  tab === "received" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground",
                )}
              >
                ได้รับ ({received.length})
              </button>
              <button
                onClick={() => setTab("sent")}
                className={cn(
                  "rounded px-2.5 py-0.5 text-[11px] transition",
                  tab === "sent" ? "bg-tint/10 text-foreground" : "text-muted-foreground hover:text-muted-foreground",
                )}
              >
                ส่ง ({sent?.length ?? 0})
              </button>
            </div>
          )}
        </div>

        {(tab === "received" ? received : sent ?? []).length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            {tab === "received" ? "ยังไม่มีข้อความชื่นชม" : "ยังไม่ได้ส่งชื่นชมให้ใคร"}
          </p>
        ) : (
          <div className="space-y-2">
            {(tab === "received" ? received : sent ?? []).slice(0, 5).map((k) => {
              const other = tab === "received" ? k.sender : k.recipient;
              return (
                <div key={k.id} className="flex gap-2 rounded-lg border border-tint/5 bg-tint/[0.02] p-3 text-xs">
                  <Avatar className="size-7 shrink-0">
                    {other?.image && <AvatarImage src={other.image} />}
                    <AvatarFallback className="bg-muted text-[10px]">
                      {other?.name?.[0] ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {k.emoji ?? "🎉"} {tab === "received" ? "จาก" : "ให้"} {other?.name ?? "—"}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">{formatThaiDate(k.createdAt)}</span>
                    </div>
                    <div className="mt-1 text-muted-foreground">{k.message}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
