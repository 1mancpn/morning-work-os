"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Maximize2, X } from "lucide-react";
import { TaskCard, GuestNameBar, ShareTopBar, useAutoRefresh, type ShareTask } from "@/components/share/share-board";

// Focused single-card share — one task instead of the whole board.
export function ShareTaskView({ token, canEdit, fetchedAt, projectName, projectColor, projectLogo, task }: { token: string; canEdit: boolean; fetchedAt: string; projectName: string; projectColor: string | null; projectLogo: string | null; task: ShareTask }) {
  const router = useRouter();
  const [guestName, setGuestName] = useState("");
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    try { setGuestName(localStorage.getItem("shareGuestName") ?? ""); } catch {}
  }, []);
  useAutoRefresh(12000);

  // Esc closes the fullscreen view; lock body scroll while it's open.
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setExpanded(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [expanded]);

  const setName = (v: string) => { setGuestName(v); try { localStorage.setItem("shareGuestName", v); } catch {} };
  const card = <TaskCard task={task} token={token} canEdit={canEdit} guestName={guestName} onChanged={() => router.refresh()} detailed />;

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl overflow-x-hidden px-3 py-5 sm:px-6 sm:py-6">
      <ShareTopBar canEdit={canEdit} label={null} fetchedAt={fetchedAt} />

      <div className="mb-4 flex items-center justify-between gap-2 sm:mb-5">
        <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
          <ProjectMark logo={projectLogo} color={projectColor} name={projectName} />
          <span className="truncate">{projectName}</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-tint/10 bg-tint/5 px-2.5 py-1.5 text-xs text-muted-foreground transition hover:bg-tint/10 hover:text-foreground"
        >
          <Maximize2 className="size-3.5" /> <span className="hidden sm:inline">ขยายเต็มจอ</span>
        </button>
      </div>

      {canEdit && <GuestNameBar value={guestName} onChange={setName} />}

      {!expanded && card}

      <footer className="mt-10 border-t border-tint/10 pt-4 text-center text-xs text-muted-foreground">
        แชร์ผ่าน Morning · Codelabs Tech — เห็นเฉพาะการ์ดนี้การ์ดเดียว
      </footer>

      {/* Fullscreen view — responsive, scrollable, Esc/✕ to close */}
      {expanded && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background">
          <div className="flex items-center justify-between gap-2 border-b border-tint/10 px-3 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
              <ProjectMark logo={projectLogo} color={projectColor} name={projectName} />
              <span className="truncate">{projectName}</span>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="ปิดเต็มจอ"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-tint/10 bg-tint/5 px-2.5 py-1.5 text-xs text-muted-foreground transition hover:bg-tint/10 hover:text-foreground"
            >
              <X className="size-4" /> <span className="hidden sm:inline">ปิด</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
            <div className="mx-auto w-full max-w-3xl">
              {canEdit && <GuestNameBar value={guestName} onChange={setName} />}
              {card}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Project logo when set, otherwise a colored initial badge — so the card is always branded.
function ProjectMark({ logo, color, name }: { logo: string | null; color: string | null; name: string }) {
  if (logo) {
    return <img src={logo} alt={name} className="size-6 shrink-0 rounded-md border border-tint/10 object-cover" />;
  }
  return (
    <span className="grid size-6 shrink-0 place-items-center rounded-md text-[11px] font-bold text-white" style={{ background: color ?? "#6366f1" }}>
      {(name || "?").trim()[0]?.toUpperCase()}
    </span>
  );
}
