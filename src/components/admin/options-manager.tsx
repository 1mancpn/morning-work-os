"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  createPosition,
  togglePosition,
  deletePosition,
  createDepartment,
  toggleDepartment,
  deleteDepartment,
} from "@/lib/actions/options";
import { toast } from "sonner";

type Item = { id: string; name: string; active: boolean; order: number };

export function OptionsManager({
  kind,
  title,
  items: initial,
}: {
  kind: "position" | "department";
  title: string;
  items: Item[];
}) {
  const [items, setItems] = useState(initial);
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();

  const add = async () => {
    if (!value.trim()) return;
    const payload = { name: value.trim() };
    start(async () => {
      try {
        const fn = kind === "position" ? createPosition : createDepartment;
        const item = await fn(payload);
        setItems((prev) => [...prev, item]);
        setValue("");
        toast.success("เพิ่มแล้ว");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const toggle = (id: string, active: boolean) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, active } : i)));
    start(async () => {
      try {
        const fn = kind === "position" ? togglePosition : toggleDepartment;
        await fn(id, active);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const remove = (id: string, name: string) => {
    if (!confirm(`ลบ "${name}"?`)) return;
    start(async () => {
      try {
        const fn = kind === "position" ? deletePosition : deleteDepartment;
        await fn(id);
        setItems((prev) => prev.filter((i) => i.id !== id));
        toast.success("ลบแล้ว");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว (อาจมีพนักงานใช้อยู่)");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardHeader>
        <CardTitle className="text-base">{title} ({items.filter((i) => i.active).length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex gap-2">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") add(); }}
            placeholder={kind === "position" ? "เช่น Software Engineer" : "เช่น Engineering"}
          />
          <Button onClick={add} size="sm" disabled={pending || !value.trim()} className="gap-1">
            <Plus className="size-4" />
          </Button>
        </div>

        <div className="mt-3 space-y-1">
          {items.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">ยังไม่มี{title}</p>
          )}
          {items.map((i) => (
            <div
              key={i.id}
              className={cn(
                "group flex items-center gap-2 rounded-md border border-tint/5 px-3 py-2 transition-colors",
                i.active ? "bg-tint/[0.02] hover:bg-tint/[0.04]" : "bg-tint/[0.01] opacity-50",
              )}
            >
              <span className="flex-1 text-sm">{i.name}</span>
              <button
                onClick={() => toggle(i.id, !i.active)}
                title={i.active ? "ซ่อน" : "แสดง"}
                className="opacity-0 transition hover:text-foreground group-hover:opacity-100"
              >
                {i.active ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              </button>
              <button
                onClick={() => remove(i.id, i.name)}
                title="ลบ"
                className="opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
