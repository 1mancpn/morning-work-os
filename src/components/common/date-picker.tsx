"use client";

import { useState } from "react";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

function startOfDayLocal(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function DatePicker({
  value,
  onChange,
  name,
  placeholder = "เลือกวันที่",
  disabled,
  fromYear,
  toYear,
  minDate,
  maxDate,
}: {
  value?: Date | null;
  onChange?: (date: Date | undefined) => void;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  fromYear?: number;
  toYear?: number;
  minDate?: Date;
  maxDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>(value ?? undefined);

  return (
    <>
      <input
        type="hidden"
        name={name}
        value={date ? format(date, "yyyy-MM-dd") : ""}
        readOnly
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className={cn(
              "w-full justify-start border-tint/10 bg-tint/[0.04] text-left font-normal hover:bg-tint/10",
              !date && "text-muted-foreground",
            )}
          >
            <CalendarIcon className="mr-2 size-4" />
            {date ? format(date, "d MMM yyyy", { locale: th }) : placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={date}
            onSelect={(d) => {
              setDate(d);
              onChange?.(d);
              if (d) setOpen(false);
            }}
            captionLayout="dropdown"
            startMonth={fromYear ? new Date(fromYear, 0) : new Date(1950, 0)}
            endMonth={toYear ? new Date(toYear, 11) : new Date(new Date().getFullYear() + 5, 11)}
            defaultMonth={date ?? minDate ?? new Date()}
            disabled={
              minDate || maxDate
                ? (d) => {
                    if (minDate && d < startOfDayLocal(minDate)) return true;
                    if (maxDate && d > startOfDayLocal(maxDate)) return true;
                    return false;
                  }
                : undefined
            }
            autoFocus
          />
        </PopoverContent>
      </Popover>
    </>
  );
}
