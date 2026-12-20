import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History } from "lucide-react";
import { formatThaiDate, formatTime } from "@/lib/utils";

export async function ActivityHistory({ userId }: { userId: string }) {
  const logs = await prisma.auditLog.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  if (logs.length === 0) return null;

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-0">
        <div className="border-b border-tint/10 px-4 py-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <History className="size-4" /> ประวัติกิจกรรม (50 ล่าสุด)
          </h3>
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-tint/5">
          {logs.map((l) => {
            const [entity, action] = splitAction(l.action);
            const meta = l.metadata as Record<string, unknown> | null;
            return (
              <div key={l.id} className="flex items-start gap-2 px-4 py-2.5 text-xs">
                <Badge variant="outline" className="mt-0.5 shrink-0 border-tint/10 bg-tint/5 text-[10px] font-mono">
                  {entity}
                </Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-foreground">
                    <span className="text-muted-foreground">{action}</span>
                    {meta?.title ? <> · <span className="truncate">{String(meta.title)}</span></> : null}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {formatThaiDate(l.createdAt)} {formatTime(l.createdAt)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function splitAction(a: string): [string, string] {
  const parts = a.split(".");
  if (parts.length < 2) return ["event", a];
  return [parts[0], parts.slice(1).join(".")];
}
