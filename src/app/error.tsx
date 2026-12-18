"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertOctagon } from "lucide-react";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-md text-center">
        <AlertOctagon className="mx-auto size-12 text-red-600 dark:text-red-400" />
        <h1 className="mt-4 text-2xl font-semibold">เกิดข้อผิดพลาด</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message || "มีบางอย่างผิดพลาด กรุณาลองอีกครั้ง"}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={reset}>ลองใหม่</Button>
          <Button variant="outline" onClick={() => (window.location.href = "/")}>กลับหน้าหลัก</Button>
        </div>
      </div>
    </div>
  );
}
