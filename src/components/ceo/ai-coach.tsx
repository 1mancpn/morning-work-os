import { Card, CardContent } from "@/components/ui/card";
import { Sparkles } from "lucide-react";

export function AiCoachCard({ summary, cached }: { summary: string | null; cached?: boolean }) {
  if (!summary) return null;

  return (
    <Card className="border-tint/10 bg-gradient-to-br from-violet-500/[0.08] via-sky-500/[0.04] to-transparent">
      <CardContent className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="size-4 text-violet-600 dark:text-violet-300" /> AI Coach
          </h3>
          <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
            {cached ? "สัปดาห์นี้" : "ใหม่"}
          </span>
        </div>
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{summary}</p>
      </CardContent>
    </Card>
  );
}
