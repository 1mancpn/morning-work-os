"use client";

import { useTransition } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ChevronDown, Check, X } from "lucide-react";
import { assignInternToCohort } from "@/lib/actions/intern-cohorts";
import { toast } from "sonner";

export function CohortAssignDropdown({
  internshipId,
  currentCohortId,
  cohorts,
}: {
  internshipId: string;
  currentCohortId: string | null;
  cohorts: { id: string; name: string }[];
}) {
  const [pending, start] = useTransition();

  const assign = (cohortId: string | null) => {
    start(async () => {
      try {
        await assignInternToCohort({ internshipId, cohortId });
        toast.success(cohortId ? "เข้ากลุ่มแล้ว" : "ออกจากกลุ่มแล้ว");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-6 gap-1 px-2 text-[11px]" disabled={pending}>
          จัดกลุ่ม <ChevronDown className="size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        {cohorts.length === 0 && (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">ยังไม่มีกลุ่ม — สร้างใน &ldquo;ตามกลุ่ม&rdquo;</div>
        )}
        {cohorts.map((c) => (
          <DropdownMenuItem key={c.id} onClick={() => assign(c.id)} className="text-sm">
            {currentCohortId === c.id && <Check className="mr-2 size-3.5 text-emerald-600 dark:text-emerald-400" />}
            <span className={currentCohortId === c.id ? "" : "ml-5"}>{c.name}</span>
          </DropdownMenuItem>
        ))}
        {currentCohortId && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => assign(null)}
              className="text-sm text-red-600 dark:text-red-300"
            >
              <X className="mr-2 size-3.5" /> ออกจากกลุ่ม
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
