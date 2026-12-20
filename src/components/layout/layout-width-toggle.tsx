"use client";

import { useEffect, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Toggles a global "full-width" layout mode, persisted in localStorage so the
// user's choice sticks across pages and sessions. Applies everywhere via the
// `html.layout-wide` class (see globals.css + the init script in root layout).
const KEY = "layoutWide";

export function LayoutWidthToggle() {
  const [wide, setWide] = useState(false);

  useEffect(() => {
    setWide(document.documentElement.classList.contains("layout-wide"));
  }, []);

  const toggle = () => {
    const next = !wide;
    setWide(next);
    document.documentElement.classList.toggle("layout-wide", next);
    try { localStorage.setItem(KEY, next ? "1" : "0"); } catch {}
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={wide ? "ย่อความกว้าง (กลับค่าปกติ)" : "ขยายเต็มจอ"}
      aria-label={wide ? "ย่อความกว้าง" : "ขยายเต็มจอ"}
      className={cn(
        "inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-tint/5 hover:text-foreground",
        wide && "text-sky-600 dark:text-sky-300",
      )}
    >
      {wide ? <Minimize2 className="size-[18px]" /> : <Maximize2 className="size-[18px]" />}
    </button>
  );
}
