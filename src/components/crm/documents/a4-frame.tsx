"use client";

import { useEffect, useRef, useState } from "react";

// ความกว้าง A4 ที่ 96dpi = 210mm ≈ 794px
const A4_WIDTH = 794;

// ล็อกสัดส่วน A4: เรนเดอร์กระดาษกว้างเต็ม A4 เสมอ แล้ว "ย่อทั้งแผ่น" (zoom) ให้พอดีจอแคบ
// แทนที่จะปล่อยให้เลย์เอาต์ถูกบีบจนเพี้ยนบนมือถือ — ตอนพิมพ์จะรีเซ็ตเป็น A4 เต็ม
export function A4Frame({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / A4_WIDTH));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={ref} className="a4-frame-outer w-full overflow-hidden">
      {/* ตอนพิมพ์: ปลด overflow-hidden + zoom + width คงที่ ไม่งั้นเบราว์เซอร์ตัดเนื้อหาที่เกินหน้าแรกทิ้ง/แบ่งหน้าผิด */}
      <style>{`@media print {
        .a4-frame-outer { overflow: visible !important; width: auto !important; }
        .a4-frame-page { zoom: 1 !important; width: auto !important; margin: 0 !important; }
      }`}</style>
      <div
        className="a4-frame-page mx-auto"
        style={{ width: A4_WIDTH, zoom: scale }}
      >
        {children}
      </div>
    </div>
  );
}
