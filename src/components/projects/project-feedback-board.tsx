"use client";

import { useState } from "react";
import { MessageSquareText, StickyNote } from "lucide-react";
import { ProjectNotes } from "@/components/projects/project-notes";
import { ProjectFeedbackLog, type FeedbackTaskRef } from "@/components/projects/project-feedback-log";
import { cn } from "@/lib/utils";

// Two top-level tabs: the daily customer-feedback log, and a free-form note.
export function ProjectFeedbackBoard({
  projectId,
  slug,
  feedback,
  feedbackLog,
  canEdit,
  tasks,
}: {
  projectId: string;
  slug: string;
  feedback: string | null;
  feedbackLog: string | null;
  canEdit: boolean;
  tasks: FeedbackTaskRef[];
}) {
  const [tab, setTab] = useState<"log" | "note">("log");

  const TABS = [
    { key: "log" as const, label: "บันทึกรายวัน", Icon: MessageSquareText },
    { key: "note" as const, label: "โน้ตอิสระ", Icon: StickyNote },
  ];

  return (
    <div className="space-y-4">
      {/* Underline tabs — matches the app's primary tab style (TabNav) */}
      <div className="border-b border-tint/10">
        <nav className="-mb-px flex flex-wrap gap-1">
          {TABS.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition",
                  on ? "border-amber-400 text-foreground" : "border-transparent text-muted-foreground hover:border-tint/20 hover:text-foreground",
                )}
              >
                <t.Icon className="size-4" />
                {t.label}
              </button>
            );
          })}
        </nav>
      </div>

      {tab === "log" ? (
        <ProjectFeedbackLog projectId={projectId} slug={slug} value={feedbackLog} canEdit={canEdit} tasks={tasks} />
      ) : (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><StickyNote className="size-4 text-violet-600 dark:text-violet-300" /> โน้ต feedback อิสระ — เขียนสรุปภาพรวม / ข้อตกลงกับลูกค้าได้ตามใจ</p>
          <ProjectNotes projectId={projectId} field="feedback" value={feedback} canEdit={canEdit} emptyLabel="ยังไม่มี feedback" />
        </div>
      )}
    </div>
  );
}
