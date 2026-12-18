"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { acceptRules } from "@/lib/actions/rules";
import { toast } from "sonner";

export function RulesAcceptForm() {
  const [agree, setAgree] = useState(false);
  const [pending, start] = useTransition();

  const onSubmit = () => {
    if (!agree) return;
    start(async () => {
      try {
        await acceptRules();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-3 border-t border-tint/10 pt-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-tint/10 bg-tint/[0.02] p-3 transition hover:bg-tint/[0.04]">
        <Checkbox
          checked={agree}
          onCheckedChange={(v) => setAgree(!!v)}
          className="mt-0.5"
        />
        <span className="text-sm">
          <span className="font-medium">ฉันได้อ่านและยินยอม</span>{" "}
          <span className="text-muted-foreground">
            ปฏิบัติตามระเบียบการใช้งานทั้งหมดข้างต้น
          </span>
        </span>
      </label>
      <Button
        onClick={onSubmit}
        disabled={!agree || pending}
        size="lg"
        className="w-full"
      >
        {pending ? "กำลังบันทึก..." : "ยินยอมและเข้าสู่ระบบ →"}
      </Button>
    </div>
  );
}
