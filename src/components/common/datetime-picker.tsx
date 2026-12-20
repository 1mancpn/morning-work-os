"use client";

import { useState } from "react";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TimeSelect } from "@/components/common/time-select";
import { cn } from "@/lib/utils";

/**
 * Date + Time combo picker with dark theme.
 * Returns ISO string via hidden input (name).
 */
export function DateTimePicker({
  value,
  onChange,
  name,
  placeholder = "เลือกวัน/เวลา",
  disabled,
  minDate,
  required,
}: {
  value?: Date | null;
  onChange?: (date: Date | undefined) => void;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  minDate?: Date;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>(value ?? undefined);
  const [time, setTime] = useState<string>(value ? format(value, "HH:mm") : "09:00");

  const combine = (d: Date | undefined, t: string): Date | undefined => {
    if (!d) return undefined;
    const [hh, mm] = t.split(":").map((n) => parseInt(n, 10) || 0);
    const out = new Date(d);
    out.setHours(hh, mm, 0, 0);
    return out;
  };

  const setDateOnly = (d: Date | undefined) => {
    const combined = combine(d, time);
    setDate(combined);
    onChange?.(combined);
  };

  const setTimeOnly = (t: string) => {
    setTime(t);
    if (date) {
      const combined = combine(date, t);
      setDate(combined);
      onChange?.(combined);
    }
  };

  return (
    <>
      <input
        type="hidden"
        name={name}
        value={date ? date.toISOString() : ""}
        required={required}
        readOnly
      />
      <div className="flex gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              className={cn(
                "flex-1 justify-start border-tint/10 bg-tint/[0.04] text-left font-normal hover:bg-tint/10",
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
                setDateOnly(d);
                if (d) setOpen(false);
              }}
              defaultMonth={date ?? new Date()}
              disabled={minDate ? { before: minDate } : undefined}
              captionLayout="dropdown"
              startMonth={new Date(2010, 0)}
              endMonth={new Date(new Date().getFullYear() + 5, 11)}
              autoFocus
            />
          </PopoverContent>
        </Popover>

        <TimeSelect value={time} onValueChange={setTimeOnly} disabled={disabled} />
      </div>
    </>
  );
}
