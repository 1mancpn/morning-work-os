"use client";

import { MessageSquare, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatThaiDate } from "@/lib/utils";
import { LineLinkCard } from "@/components/onboarding/line-link-card";

export function LineStatusCard({
  linked,
  linkedAt,
  linkCode,
}: {
  linked: boolean;
  linkedAt: Date | null;
  linkCode: string | null;
}) {
  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <MessageSquare className="size-4" /> LINE
          </span>
          {linked ? (
            <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">Linked</Badge>
          ) : (
            <Badge variant="outline" className="border-zinc-500/30 bg-zinc-500/10 text-muted-foreground">Not linked</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {linked ? (
          <div className="flex items-center gap-2 text-sm">
            <Check className="size-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-muted-foreground">เชื่อมเมื่อ {linkedAt ? formatThaiDate(linkedAt) : ""}</span>
          </div>
        ) : linkCode ? (
          <LineLinkCard code={linkCode} linked={false} />
        ) : (
          <p className="text-sm text-muted-foreground">ยังไม่ได้สร้างรหัส — ไปที่หน้า onboarding</p>
        )}
      </CardContent>
    </Card>
  );
}
