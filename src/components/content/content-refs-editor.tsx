"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Plus, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setContentRefs } from "@/lib/actions/content";
import { toast } from "sonner";

const hrefOf = (u: string) => (u.startsWith("http") ? u : `https://${u}`);

// Inline add/remove of reference links on the detail page (no full edit dialog needed).
export function ContentRefsEditor({ contentId, initial }: { contentId: string; initial: string[] }) {
  const [refs, setRefs] = useState<string[]>(initial);
  const [adding, setAdding] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const persist = (next: string[]) => {
    const prev = refs;
    setRefs(next);
    start(async () => {
      try { await setContentRefs(contentId, next); router.refresh(); }
      catch (e) { setRefs(prev); toast.error(e instanceof Error ? e.message : "ล้มเหลว"); }
    });
  };

  const add = () => {
    const v = adding.trim();
    if (!v) return;
    setAdding("");
    persist([...refs, v]);
  };
  const remove = (i: number) => persist(refs.filter((_, j) => j !== i));

  return (
    <div className="space-y-1.5">
      {refs.length === 0 && <span className="text-muted-foreground">— ยังไม่มีลิงก์อ้างอิง —</span>}
      {refs.map((r, i) => (
        <div key={i} className="group flex items-center gap-2">
          <a href={hrefOf(r)} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1 break-all text-sky-600 dark:text-sky-300 hover:underline">
            <ExternalLink className="size-3.5 shrink-0" /> <span className="truncate">{r}</span>
          </a>
          <button type="button" onClick={() => remove(i)} disabled={pending} className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 transition hover:text-red-600 dark:text-red-400 group-hover:opacity-100"><X className="size-3.5" /></button>
        </div>
      ))}
      <div className="flex items-center gap-1.5 pt-0.5">
        <Input value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder="วางลิงก์อ้างอิง แล้ว Enter" className="h-8 text-xs" disabled={pending} />
        <Button type="button" size="sm" variant="outline" className="h-8 shrink-0 gap-1 px-2 text-[11px]" onClick={add} disabled={pending || !adding.trim()}>
          {pending ? <Check className="size-3.5" /> : <Plus className="size-3.5" />} เพิ่ม
        </Button>
      </div>
    </div>
  );
}
