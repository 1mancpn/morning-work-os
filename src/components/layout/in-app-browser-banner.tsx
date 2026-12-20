"use client";

import { useEffect, useState } from "react";
import { Copy, Check, AlertTriangle } from "lucide-react";

type Detected = "line" | "facebook" | "instagram" | "messenger" | "tiktok" | "other" | null;

function detect(ua: string): Detected {
  const u = ua.toLowerCase();
  if (u.includes("line/")) return "line";
  if (u.includes("fban") || u.includes("fbav")) return "facebook";
  if (u.includes("messenger")) return "messenger";
  if (u.includes("instagram")) return "instagram";
  if (u.includes("tiktok") || u.includes("musical_ly")) return "tiktok";
  // Generic webview heuristic (Android WebView / iOS WKWebView without Safari)
  const isAndroidWv = u.includes("android") && u.includes("wv");
  const isIosNonSafari =
    /iphone|ipad/.test(u) && !u.includes("safari/") && !u.includes("crios/") && !u.includes("fxios/");
  if (isAndroidWv || isIosNonSafari) return "other";
  return null;
}

const LABELS: Record<NonNullable<Detected>, string> = {
  line: "LINE",
  facebook: "Facebook",
  messenger: "Messenger",
  instagram: "Instagram",
  tiktok: "TikTok",
  other: "in-app browser",
};

export function InAppBrowserBanner() {
  const [kind, setKind] = useState<Detected>(null);
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");

  useEffect(() => {
    setKind(detect(navigator.userAgent));
    setUrl(window.location.href);
  }, []);

  if (!kind) return null;
  // In LINE we have LIFF Quick Login below — no need to nag about Google
  if (kind === "line") return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const isIos = /iphone|ipad/i.test(typeof navigator !== "undefined" ? navigator.userAgent : "");

  return (
    <div className="mb-4 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-100">
      <div className="mb-2 flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" />
        <div className="font-semibold">
          Google ไม่อนุญาตให้ login ใน {LABELS[kind]}
        </div>
      </div>
      <p className="mb-3 leading-relaxed text-amber-700 dark:text-amber-100/80">
        กรุณาเปิดหน้านี้ใน <b>{isIos ? "Safari" : "Chrome"}</b> เพื่อเข้าสู่ระบบ:
      </p>
      <ol className="mb-3 list-inside list-decimal space-y-1 text-amber-700 dark:text-amber-100/80">
        <li>กดเมนู (จุด/ขีด) มุมขวาบน</li>
        <li>เลือก <b>เปิดใน {isIos ? "Safari" : "Chrome"}</b></li>
        <li>กดปุ่ม Login Google ในหน้านี้อีกครั้ง</li>
      </ol>
      <button
        type="button"
        onClick={copy}
        className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/20 px-2.5 py-1.5 font-medium text-amber-700 dark:text-amber-100 transition hover:bg-amber-500/30"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? "คัดลอกแล้ว — วางใน Chrome ได้เลย" : "คัดลอกลิงก์เพื่อวางใน Chrome"}
      </button>
    </div>
  );
}
