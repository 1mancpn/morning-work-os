"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { setThemePreference } from "@/lib/actions/theme";
import { cn } from "@/lib/utils";

export function ThemeSettingCard() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const choose = (t: "light" | "dark") => {
    setTheme(t);
    void setThemePreference(t);
  };

  const active = mounted ? resolvedTheme : undefined;
  const opts = [
    { key: "light" as const, label: "สว่าง", icon: Sun },
    { key: "dark" as const, label: "มืด", icon: Moon },
  ];

  return (
    <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
      <CardHeader>
        <CardTitle className="text-base">ธีม</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-3 text-sm text-muted-foreground">
          เลือกโหมดแสดงผล — ระบบจะจำค่านี้ไว้กับบัญชีของคุณ เปิดจากเครื่องไหนก็เป็นโหมดเดิม
        </p>
        <div className="grid max-w-sm grid-cols-2 gap-2">
          {opts.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => choose(key)}
              className={cn(
                "flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-colors",
                active === key
                  ? "border-primary/40 bg-primary/10 text-foreground"
                  : "border-tint/10 bg-tint/[0.02] text-muted-foreground hover:bg-tint/[0.06] hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
