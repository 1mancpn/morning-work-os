"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

declare global {
  interface Window {
    liff?: {
      init: (config: { liffId: string }) => Promise<void>;
      isLoggedIn: () => boolean;
      login: (opts?: { redirectUri?: string }) => void;
      getIDToken: () => string | null;
      isInClient: () => boolean;
    };
  }
}

const LIFF_SDK_URL = "https://static.line-scdn.net/liff/edge/2/sdk.js";

function isLineUA() {
  if (typeof navigator === "undefined") return false;
  return /line\//i.test(navigator.userAgent);
}

export function LineQuickLogin({
  liffId,
  callbackUrl = "/dashboard",
}: {
  liffId: string | undefined;
  callbackUrl?: string;
}) {
  const [show, setShow] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!liffId) return;
    if (!isLineUA()) return;
    setShow(true);

    let cancelled = false;
    const load = async () => {
      try {
        if (!window.liff) {
          await new Promise<void>((resolve, reject) => {
            const s = document.createElement("script");
            s.src = LIFF_SDK_URL;
            s.async = true;
            s.onload = () => resolve();
            s.onerror = () => reject(new Error("liff_sdk_load_failed"));
            document.head.appendChild(s);
          });
        }
        if (cancelled) return;
        await window.liff!.init({ liffId });
        if (cancelled) return;
        setReady(true);
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("ไม่สามารถโหลด LINE LIFF — ลองรีเฟรช");
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [liffId]);

  if (!show) return null;

  const onClick = async () => {
    if (!window.liff || !ready) return;
    setLoading(true);
    setError(null);
    try {
      if (!window.liff.isLoggedIn()) {
        window.liff.login({ redirectUri: window.location.href });
        return;
      }
      const idToken = window.liff.getIDToken();
      if (!idToken) throw new Error("no_id_token");

      const res = await fetch("/api/auth/line", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const code = data?.error ?? "unknown";
        const msg =
          code === "line_not_linked"
            ? "บัญชี LINE ของคุณยังไม่ได้ผูกกับระบบ — กรุณา login ผ่าน Google ครั้งแรกใน Chrome ก่อน"
            : code === "user_inactive"
              ? "บัญชียังไม่ได้รับอนุมัติ"
              : `เข้าระบบล้มเหลว (${code})`;
        setError(msg);
        return;
      }
      window.location.href = callbackUrl;
    } catch (e) {
      console.error(e);
      setError("เกิดข้อผิดพลาด — ลองใหม่");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 border-t border-tint/10 pt-4">
      <button
        type="button"
        onClick={onClick}
        disabled={!ready || loading}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-100 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? <Loader2 className="size-4 animate-spin" /> : <LineIcon />}
        {loading ? "กำลังเข้าระบบ..." : "เข้าระบบด่วนผ่าน LINE"}
      </button>
      <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
        ใช้ได้เฉพาะคนที่เคย login Google + ผูก LINE แล้ว
      </p>
      {error && (
        <p className="mt-2 rounded-md border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-red-600 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

function LineIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  );
}
