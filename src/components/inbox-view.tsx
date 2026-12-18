"use client";

import { useEffect, useState, useTransition } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Mail, Search, RefreshCw, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

type Msg = {
  id: string;
  from: string;
  subject: string;
  snippet: string;
  date: string;
  unread: boolean;
  labels: string[];
};

type Full = Msg & { to?: string; html: string | null; text: string | null };

export function InboxView() {
  const [messages, setMessages] = useState<Msg[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(7);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Full | null>(null);
  const [pending, start] = useTransition();

  const load = (d = days, q = query) => {
    start(async () => {
      setError(null);
      try {
        const params = new URLSearchParams({ days: String(d) });
        if (q) params.set("q", q);
        const res = await fetch(`/api/inbox?${params}`);
        const json = await res.json();
        if (res.ok) setMessages(json.messages);
        else setError(json.error ?? `Error ${res.status}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Network error");
      }
    });
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openMessage = async (id: string) => {
    try {
      const res = await fetch(`/api/inbox?id=${id}`);
      const json = await res.json();
      if (res.ok) {
        setOpen(json.message);
        // Optimistically mark the list item as read — server has already recorded it
        setMessages((prev) =>
          prev ? prev.map((m) => (m.id === id ? { ...m, unread: false } : m)) : prev,
        );
      } else {
        setError(json.error);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") load(days, query); }}
            placeholder="ค้นหา: from:name หรือ keyword"
            className="pl-9"
          />
        </div>
        <div className="flex gap-1.5">
          {[1, 3, 7, 14, 30].map((d) => (
            <button
              key={d}
              onClick={() => { setDays(d); load(d, query); }}
              className={`rounded-md border px-3 py-1 text-xs transition ${
                days === d
                  ? "border-tint/30 bg-tint/10 text-foreground"
                  : "border-tint/10 bg-tint/5 text-muted-foreground hover:bg-tint/10"
              }`}
            >
              {d} วัน
            </button>
          ))}
        </div>
        <Button onClick={() => load()} size="sm" variant="outline" disabled={pending} className="gap-1.5">
          <RefreshCw className={`size-3.5 ${pending ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {error && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardContent className="p-4 text-sm text-red-600 dark:text-red-300">
            {error}
            <p className="mt-2 text-xs text-muted-foreground">ลอง sign out แล้ว sign in ใหม่ เพื่ออนุญาต Gmail</p>
          </CardContent>
        </Card>
      )}

      {messages === null && !error && (
        <div className="space-y-1.5">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
        </div>
      )}

      {messages && messages.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
          <Mail className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">ไม่มีอีเมล</p>
        </div>
      )}

      {messages && messages.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-tint/10 bg-tint/[0.02]">
          {messages.map((m) => (
            <button
              key={m.id}
              onClick={() => openMessage(m.id)}
              className={cn(
                "flex w-full items-start gap-3 border-b border-tint/5 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-tint/5",
                m.unread && "bg-tint/[0.02]",
              )}
            >
              <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", m.unread ? "bg-sky-400" : "bg-transparent")} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className={cn("truncate text-sm", m.unread ? "font-semibold text-foreground" : "text-muted-foreground")}>
                    {parseFrom(m.from)}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {new Date(m.date).toLocaleDateString("th-TH", { day: "numeric", month: "short" })}
                  </span>
                </div>
                <div className="truncate text-sm text-muted-foreground">{m.subject}</div>
                <div className="truncate text-xs text-muted-foreground">{m.snippet}</div>
              </div>
              {m.unread && (
                <Badge variant="outline" className="shrink-0 border-sky-500/30 bg-sky-500/10 text-[10px] text-sky-600 dark:text-sky-300">
                  ใหม่
                </Badge>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Message detail dialog */}
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent aria-describedby={undefined} className="w-[95vw] !max-w-5xl max-h-[90vh] overflow-hidden sm:w-[90vw]">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle className="pr-8 text-base">{open.subject}</DialogTitle>
              </DialogHeader>
              <div className="mb-3 border-b border-tint/10 pb-3 text-xs text-muted-foreground">
                <div><span className="text-muted-foreground">จาก:</span> {open.from}</div>
                {open.to && <div><span className="text-muted-foreground">ถึง:</span> {open.to}</div>}
                <div className="font-mono">{new Date(open.date).toLocaleString("th-TH")}</div>
              </div>
              <div className="overflow-hidden rounded-lg border border-tint/10 bg-white">
                {open.html ? (
                  <iframe
                    title={open.subject}
                    sandbox="allow-same-origin allow-popups"
                    srcDoc={wrapEmailHtml(open.html)}
                    className="block h-[65vh] w-full border-0 bg-white"
                  />
                ) : (
                  <pre className="h-[65vh] overflow-y-auto whitespace-pre-wrap bg-zinc-50 p-6 text-sm text-muted-foreground/50">
                    {open.text ?? open.snippet}
                  </pre>
                )}
              </div>
              <div className="mt-3 flex justify-end">
                <a
                  href={`https://mail.google.com/mail/u/0/#inbox/${open.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm" className="gap-1.5 border-tint/10 bg-tint/5">
                    <ExternalLink className="size-3.5" /> เปิดใน Gmail
                  </Button>
                </a>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function parseFrom(from: string) {
  // "Name <email@host>" → "Name" ; else just email
  const m = from.match(/^(.+?)\s*<(.+)>$/);
  return (m?.[1] ?? from).replace(/^"|"$/g, "");
}

function wrapEmailHtml(html: string) {
  const sanitized = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "");
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base target="_blank" />
<style>
  body {
    margin: 0;
    padding: 20px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Thai", sans-serif;
    font-size: 15px;
    line-height: 1.6;
    color: #1f2937;
    background: #ffffff;
    word-wrap: break-word;
  }
  img { max-width: 100%; height: auto; }
  a { color: #2563eb; }
  table { max-width: 100%; }
  pre, code { background: #f3f4f6; padding: 2px 6px; border-radius: 4px; }
  blockquote { border-left: 3px solid #d1d5db; padding-left: 12px; color: #6b7280; margin-left: 0; }
</style>
</head>
<body>${sanitized}</body>
</html>`;
}
