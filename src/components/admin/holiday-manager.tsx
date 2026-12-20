"use client";

import { useState, useTransition } from "react";
import { format } from "date-fns";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createHoliday, deleteHoliday } from "@/lib/actions/holidays";
import { DatePicker } from "@/components/common/date-picker";
import { toast } from "sonner";
import { formatThaiDate } from "@/lib/utils";

type Holiday = {
  id: string;
  name: string;
  date: Date;
  endDate: Date | null;
  emoji: string | null;
  description: string | null;
};

const EMOJIS = ["🎉", "🎊", "🎂", "🎆", "🏝️", "🎄", "🪔", "🏛️", "🙏", "🧧", "🌸", "📅"];

export function HolidayManager({ holidays: initial }: { holidays: Holiday[] }) {
  const [holidays, setHolidays] = useState(initial);
  const [open, setOpen] = useState(false);
  const [emoji, setEmoji] = useState("🎉");
  const [date, setDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [pending, start] = useTransition();

  const add = async (fd: FormData) => {
    if (!date) {
      toast.error("กรุณาเลือกวันที่");
      return;
    }
    start(async () => {
      try {
        const h = await createHoliday({
          name: fd.get("name"),
          date: format(date, "yyyy-MM-dd"),
          endDate: endDate ? format(endDate, "yyyy-MM-dd") : null,
          emoji,
          description: fd.get("description") || null,
        });
        setHolidays((prev) => [...prev, h].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()));
        toast.success("เพิ่มวันหยุดแล้ว");
        setOpen(false);
        setEmoji("🎉");
        setDate(null);
        setEndDate(null);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const del = (id: string, name: string) => {
    if (!confirm(`ลบ "${name}"?`)) return;
    start(async () => {
      await deleteHoliday(id);
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      toast.success("ลบแล้ว");
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{holidays.length} วันหยุดในปีนี้</p>
        <Button size="sm" onClick={() => setOpen((o) => !o)} className="gap-1.5">
          <Plus className="size-4" /> เพิ่มวันหยุด
        </Button>
      </div>

      {open && (
        <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.04] to-transparent">
          <CardHeader className="pb-3"><CardTitle className="text-base">วันหยุดใหม่</CardTitle></CardHeader>
          <CardContent>
            <form action={add} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Emoji</Label>
                <div className="flex flex-wrap gap-1">
                  {EMOJIS.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => setEmoji(e)}
                      className={`flex size-9 items-center justify-center rounded-lg border text-lg transition ${
                        emoji === e ? "border-amber-500/50 bg-amber-500/15 scale-105" : "border-tint/10 bg-tint/5 hover:bg-tint/10"
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="name">ชื่อวันหยุด</Label>
                <Input id="name" name="name" required placeholder="เช่น วันสงกรานต์" autoFocus />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>วันที่เริ่ม <span className="text-red-600 dark:text-red-400">*</span></Label>
                  <DatePicker value={date} onChange={(d) => setDate(d ?? null)} placeholder="เลือกวัน" />
                </div>
                <div className="space-y-1.5">
                  <Label>ถึง (ไม่บังคับ)</Label>
                  <DatePicker value={endDate} onChange={(d) => setEndDate(d ?? null)} placeholder="วันเดียวกัน หรือเลือก" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">คำอธิบาย (ไม่บังคับ)</Label>
                <Input id="description" name="description" />
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>ยกเลิก</Button>
                <Button type="submit" disabled={pending}>บันทึก</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-1">
        {holidays.length === 0 ? (
          <p className="rounded-lg border border-dashed border-tint/10 bg-tint/[0.02] py-8 text-center text-sm text-muted-foreground">
            ยังไม่มีวันหยุด
          </p>
        ) : (
          holidays.map((h) => (
            <div key={h.id} className="group flex items-center gap-3 rounded-lg border border-tint/10 bg-tint/[0.02] p-3">
              <span className="text-2xl">{h.emoji ?? "🎉"}</span>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{h.name}</div>
                <div className="text-xs text-muted-foreground">
                  {formatThaiDate(h.date)}
                  {h.endDate && ` - ${formatThaiDate(h.endDate)}`}
                </div>
                {h.description && <div className="mt-0.5 text-xs text-muted-foreground">{h.description}</div>}
              </div>
              <button onClick={() => del(h.id, h.name)} className="opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover:opacity-100">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
