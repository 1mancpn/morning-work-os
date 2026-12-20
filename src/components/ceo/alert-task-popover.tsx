"use client";

import Link from "next/link";
import { format, isToday } from "date-fns";
import { th } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type AlertTask = {
  id: string;
  title: string;
  dueDate: string | null;
  user: { id: string; name: string | null; email: string; image: string | null };
};

type Tone = "red" | "orange";

export function AlertTaskPopover({
  label,
  tasks,
  tone,
  emptyText = "ไม่มี",
}: {
  label: string;
  tasks: AlertTask[];
  tone: Tone;
  emptyText?: string;
}) {
  const styles = {
    red: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300 hover:bg-red-500/20",
    orange:
      "border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-300 hover:bg-orange-500/20",
  };

  if (tasks.length === 0) {
    return (
      <Badge variant="outline" className={styles[tone]}>
        {label}
      </Badge>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="cursor-pointer">
          <Badge
            variant="outline"
            className={cn("transition-colors", styles[tone])}
          >
            {label}
          </Badge>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[360px] max-w-[90vw] border-tint/10 bg-card/95 p-0 backdrop-blur"
      >
        <div className="border-b border-tint/5 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label} ({tasks.length})
        </div>
        <div className="max-h-[420px] overflow-y-auto divide-y divide-tint/5">
          {tasks.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            tasks.map((t) => {
              const due = t.dueDate ? new Date(t.dueDate) : null;
              const overdue = due ? due < new Date() : false;
              const dueLabel = due
                ? overdue
                  ? "เกิน"
                  : isToday(due)
                    ? "วันนี้"
                    : format(due, "d MMM", { locale: th })
                : null;
              return (
                <Link
                  key={t.id}
                  href={`/ceo/people/${t.user.id}`}
                  className="flex items-start gap-2 px-3 py-2 text-xs transition-colors hover:bg-tint/5"
                >
                  <Avatar className="size-6 shrink-0">
                    {t.user.image && <AvatarImage src={t.user.image} />}
                    <AvatarFallback className="bg-muted text-[10px]">
                      {t.user.name?.[0] ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">
                      {t.title}
                    </div>
                    <div className="truncate text-[10px] text-muted-foreground">
                      {t.user.name ?? t.user.email}
                    </div>
                  </div>
                  {dueLabel && (
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-mono tabular-nums",
                        overdue
                          ? "bg-red-500/15 font-semibold text-red-600 dark:text-red-300"
                          : "text-muted-foreground",
                      )}
                    >
                      {dueLabel}
                    </span>
                  )}
                </Link>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
