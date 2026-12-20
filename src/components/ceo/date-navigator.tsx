"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { format, addDays, subDays, isToday as isDateToday } from "date-fns";
import { th } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

export function DateNavigator({ currentDate }: { currentDate: Date }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const isToday = isDateToday(currentDate);

  const go = (d: Date) => {
    const isSameAsToday = isDateToday(d);
    const params = new URLSearchParams(searchParams.toString());
    if (isSameAsToday) params.delete("date");
    else params.set("date", format(d, "yyyy-MM-dd"));
    const qs = params.toString();
    router.push(qs ? `/ceo?${qs}` : "/ceo");
  };

  const prev = () => go(subDays(currentDate, 1));
  const next = () => go(addDays(currentDate, 1));
  const today = () => go(new Date());
  const yesterday = () => go(subDays(new Date(), 1));
  const sevenDaysAgo = () => go(subDays(new Date(), 7));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-md border border-tint/10 bg-tint/[0.02]">
        <Button variant="ghost" size="icon" onClick={prev} className="size-8 rounded-r-none">
          <ChevronLeft className="size-4" />
        </Button>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="ghost" className="h-8 gap-2 rounded-none border-x border-tint/10 px-3 font-normal">
              <CalendarDays className="size-3.5 text-muted-foreground" />
              <span className={cn("text-sm", isToday && "font-semibold text-amber-600 dark:text-amber-300")}>
                {isToday ? "วันนี้" : format(currentDate, "EEE d MMM yyyy", { locale: th })}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={currentDate}
              onSelect={(d) => {
                if (d) {
                  go(d);
                  setOpen(false);
                }
              }}
              disabled={{ after: new Date() }}
              captionLayout="dropdown"
              startMonth={new Date(2024, 0)}
              endMonth={new Date()}
              autoFocus
            />
          </PopoverContent>
        </Popover>
        <Button variant="ghost" size="icon" onClick={next} disabled={isToday} className="size-8 rounded-l-none">
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="flex gap-1">
        <Button variant="outline" size="sm" onClick={today} className={cn("h-8 border-tint/10 bg-tint/[0.02] text-xs", isToday && "border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-300")}>
          วันนี้
        </Button>
        <Button variant="outline" size="sm" onClick={yesterday} className="h-8 border-tint/10 bg-tint/[0.02] text-xs">
          เมื่อวาน
        </Button>
        <Button variant="outline" size="sm" onClick={sevenDaysAgo} className="h-8 border-tint/10 bg-tint/[0.02] text-xs">
          7 วันก่อน
        </Button>
      </div>
    </div>
  );
}
