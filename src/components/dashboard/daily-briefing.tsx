"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw, Mail, Calendar, ClipboardList, Zap, Sparkles } from "lucide-react";

type Briefing = {
  summary: string;
  today: string[];
  tomorrow: string[];
  thisWeek: string[];
  nextWeek: string[];
  prepare: string[];
  importantEmails: Array<{ subject: string; from: string; why: string; urgency: "HIGH" | "MEDIUM" | "LOW" }>;
};

const urgencyColor = {
  HIGH: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300",
  MEDIUM: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  LOW: "border-zinc-500/30 bg-zinc-500/10 text-muted-foreground",
};

export function DailyBriefing() {
  const [data, setData] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/briefing");
      const json = await res.json();
      if (res.ok) {
        setData(json.briefing);
        setEmailError(json.emailError);
      } else {
        setError(json.error ?? `Error ${res.status}`);
        setEmailError(json.emailError);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/[0.04] via-tint/[0.02] to-transparent">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <Sparkles className="size-4 text-amber-600 dark:text-amber-300" />
            <span className="bg-gradient-to-r from-amber-200 to-amber-100 bg-clip-text text-transparent">
              AI Daily Briefing
            </span>
          </span>
          <Button size="icon" variant="ghost" onClick={load} disabled={loading} className="size-8 hover:bg-tint/5">
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading && !data ? (
          <div className="space-y-3">
            <Skeleton className="h-16" />
            <Skeleton className="h-24" />
          </div>
        ) : error ? (
          <div className="text-sm text-red-600 dark:text-red-300">
            <p>{error}</p>
            {emailError && <p className="mt-1 text-xs text-muted-foreground">อีเมล: {emailError}</p>}
          </div>
        ) : data ? (
          <>
            <p className="text-sm leading-relaxed text-foreground">{data.summary}</p>

            <div className="grid gap-3 sm:grid-cols-2">
              <Section icon={Zap} title="วันนี้" items={data.today} tone="text-amber-600 dark:text-amber-300" />
              <Section icon={Calendar} title="พรุ่งนี้" items={data.tomorrow} tone="text-sky-600 dark:text-sky-300" />
              <Section icon={Calendar} title="สัปดาห์นี้" items={data.thisWeek} tone="text-violet-600 dark:text-violet-300" />
              <Section icon={Calendar} title="สัปดาห์หน้า" items={data.nextWeek} tone="text-muted-foreground" />
            </div>

            {data.prepare.length > 0 && (
              <Section icon={ClipboardList} title="สิ่งที่ต้องเตรียม" items={data.prepare} tone="text-emerald-600 dark:text-emerald-300" />
            )}

            {data.importantEmails.length > 0 && (
              <div>
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                  <Mail className="size-4" /> อีเมลสำคัญ
                </div>
                <div className="space-y-1.5">
                  {data.importantEmails.map((e, i) => (
                    <div key={i} className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{e.subject}</div>
                          <div className="truncate text-xs text-muted-foreground">{e.from}</div>
                        </div>
                        <Badge variant="outline" className={`shrink-0 text-[10px] ${urgencyColor[e.urgency]}`}>
                          {e.urgency}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">{e.why}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {emailError && <p className="text-xs text-muted-foreground">หมายเหตุ: {emailError}</p>}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Section({ icon: Icon, title, items, tone }: { icon: React.ElementType; title: string; items: string[]; tone: string }) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-lg border border-tint/5 bg-tint/[0.02] p-3">
      <div className={`mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${tone}`}>
        <Icon className="size-3" />
        {title}
      </div>
      <ul className="space-y-1 text-sm text-muted-foreground">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-muted-foreground">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
