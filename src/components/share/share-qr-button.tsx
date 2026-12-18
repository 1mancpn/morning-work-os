"use client";

import { useState, useMemo } from "react";
import qrcode from "qrcode-generator";
import { QrCode, Download } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// QR code for the CURRENT share URL — customer scans to open the live progress board.
// Pure client-side (qrcode-generator, no deps/network) so nothing leaks to a 3rd party.
export function ShareQrButton({ name }: { name?: string | null }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");

  const openDialog = () => {
    setUrl(typeof window !== "undefined" ? window.location.href : "");
    setOpen(true);
  };

  const imgSrc = useMemo(() => {
    if (!url) return "";
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    return qr.createDataURL(8, 2); // gif data URL — shown crisp via image-rendering:pixelated
  }, [url]);

  const downloadPng = () => {
    if (!url) return;
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    const cell = 12, margin = 4;
    const count = qr.getModuleCount();
    const size = (count + margin * 2) * cell;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#000000";
    for (let r = 0; r < count; r++)
      for (let c = 0; c < count; c++)
        if (qr.isDark(r, c)) ctx.fillRect((c + margin) * cell, (r + margin) * cell, cell, cell);
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `qr-${(name || "share").replace(/[^\w-]+/g, "-").toLowerCase()}.png`;
    a.click();
  };

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        aria-label="QR code สำหรับลิงก์นี้"
        title="QR code สำหรับลิงก์นี้"
        className="inline-flex size-9 items-center justify-center rounded-lg border border-tint/10 text-muted-foreground transition hover:bg-tint/5 hover:text-foreground"
      >
        <QrCode className="size-[18px]" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-base">สแกนเพื่อเปิดหน้านี้{name ? ` · ${name}` : ""}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3">
            {imgSrc && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imgSrc} alt="QR code" className="size-56 rounded-xl border border-tint/10 bg-white p-2 [image-rendering:pixelated]" />
            )}
            <p className="max-w-full break-all text-center text-[11px] text-muted-foreground">{url}</p>
            <button
              type="button"
              onClick={downloadPng}
              className="inline-flex items-center gap-1.5 rounded-lg border border-tint/10 bg-tint/5 px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-tint/10"
            >
              <Download className="size-3.5" /> ดาวน์โหลด PNG
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
