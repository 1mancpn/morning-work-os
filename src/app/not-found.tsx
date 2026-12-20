import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" />
      <div className="relative max-w-md text-center">
        <div className="bg-gradient-to-b from-white to-zinc-500 bg-clip-text font-mono text-[120px] font-bold leading-none text-transparent">
          404
        </div>
        <h1 className="mt-4 text-2xl font-semibold">หน้านี้ไม่มีอยู่</h1>
        <p className="mt-2 text-muted-foreground">ลิงก์อาจผิดหรือถูกย้ายไปแล้ว</p>
        <Link href="/" className="mt-6 inline-block">
          <Button>กลับหน้าหลัก</Button>
        </Link>
      </div>
    </div>
  );
}
