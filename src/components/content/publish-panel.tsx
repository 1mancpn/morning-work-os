"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Share2 as Facebook, Send, CalendarClock, Check, AlertTriangle, X, Copy, ExternalLink, Image as ImageIcon, Square, CheckSquare, Eye, Globe, ThumbsUp, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DateTimePicker } from "@/components/common/datetime-picker";
import { publishContentNow, scheduleContentPublish, cancelScheduledPublish, updateContentCaption, updateContentFirstComment, updateContentShareGroups } from "@/lib/actions/content-social";
import type { FbGroup } from "@/components/content/facebook-connect";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type ShareGroup = { url: string; name: string; done: boolean };

const fmt = (d: string | Date) =>
  new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(d));

export function PublishPanel({
  contentId,
  connected,
  pageName,
  title,
  caption: initialCaption,
  publishAt,
  autoPublish,
  isScheduled,
  fbPostedAt,
  postError,
  link,
  images,
  channelGroups,
  shareGroups: initialShareGroups,
  firstComment: initialFirstComment,
  checklistDone,
  checklistTotal,
}: {
  contentId: string;
  connected: boolean;
  pageName: string | null;
  title: string;
  caption: string | null;
  publishAt: string | null;
  autoPublish: boolean;
  isScheduled: boolean;
  fbPostedAt: string | null;
  postError: string | null;
  link: string | null;
  images: string[];
  channelGroups: FbGroup[];
  shareGroups: ShareGroup[];
  firstComment: string | null;
  checklistDone: number;
  checklistTotal: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [caption, setCaption] = useState(initialCaption ?? "");
  const [firstComment, setFirstComment] = useState(initialFirstComment ?? "");
  const [when, setWhen] = useState<Date | null>(publishAt ? new Date(publishAt) : null);
  const [groups, setGroups] = useState<ShareGroup[]>(initialShareGroups);
  const [previewOpen, setPreviewOpen] = useState(false);

  // pre-post QA checklist gate (empty checklist = no gate)
  const checklistBlocked = checklistTotal > 0 && checklistDone < checklistTotal;

  const armed = autoPublish && isScheduled;

  const saveCaption = () => {
    if ((initialCaption ?? "") === caption) return;
    start(async () => {
      try {
        await updateContentCaption(contentId, caption);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "บันทึกแคปชันไม่สำเร็จ");
      }
    });
  };

  const saveFirstComment = () => {
    if ((initialFirstComment ?? "") === firstComment) return;
    start(async () => {
      try {
        await updateContentFirstComment(contentId, firstComment);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "บันทึกคอมเมนต์ไม่สำเร็จ");
      }
    });
  };

  const postNow = () => {
    if (!connected) { toast.error("ยังไม่ได้เชื่อมเพจ Facebook — ไปเชื่อมที่หน้า เพจ & ช่องทาง ก่อน"); return; }
    if (checklistBlocked) { toast.error(`เช็กลิสต์ตรวจก่อนโพสต์ยังไม่ครบ (${checklistDone}/${checklistTotal})`); return; }
    if (!confirm("โพสต์ขึ้น Facebook Page ตอนนี้เลย?")) return;
    start(async () => {
      const res = await publishContentNow(contentId);
      if (res.ok) {
        toast.success("โพสต์ขึ้น Facebook แล้ว");
        router.refresh();
      } else {
        toast.error(res.error || "โพสต์ไม่สำเร็จ");
        router.refresh();
      }
    });
  };

  const schedule = () => {
    if (!connected) { toast.error("ยังไม่ได้เชื่อมเพจ Facebook — ไปเชื่อมที่หน้า เพจ & ช่องทาง ก่อน"); return; }
    if (checklistBlocked) { toast.error(`เช็กลิสต์ตรวจก่อนโพสต์ยังไม่ครบ (${checklistDone}/${checklistTotal})`); return; }
    if (!when) { toast.error("เลือกวันเวลาที่จะโพสต์ก่อน"); return; }
    if (when.getTime() < Date.now()) { toast.error("เวลาที่เลือกผ่านไปแล้ว"); return; }
    start(async () => {
      try {
        await scheduleContentPublish(contentId, { caption, publishAt: when.toISOString() });
        toast.success(`ตั้งเวลาโพสต์ ${fmt(when)} แล้ว`);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ตั้งเวลาไม่สำเร็จ");
      }
    });
  };

  const cancel = () => {
    start(async () => {
      try {
        await cancelScheduledPublish(contentId);
        toast.success("ยกเลิกการตั้งเวลาแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  // persist per-post group selection (fire-and-forget; UI already updated)
  const persist = (next: ShareGroup[]) => {
    setGroups(next);
    start(async () => {
      try {
        await updateContentShareGroups(contentId, next);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
      }
    });
  };

  const toggleInclude = (g: FbGroup) => {
    const exists = groups.find((x) => x.url === g.url);
    if (exists) persist(groups.filter((x) => x.url !== g.url));
    else persist([...groups, { url: g.url, name: g.name || "", done: false }]);
  };

  const toggleDone = (url: string) => {
    persist(groups.map((x) => (x.url === url ? { ...x, done: !x.done } : x)));
  };

  const shareToGroup = async (url: string) => {
    const text = `${caption || title}${link ? `\n\n${link}` : ""}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("คัดลอกข้อความแล้ว — ไปแปะในกลุ่มได้เลย");
    } catch {
      /* clipboard may be blocked; still open the group */
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const selectedCount = groups.length;
  const doneCount = groups.filter((g) => g.done).length;

  return (
    <div className="rounded-xl border border-blue-500/20 bg-blue-500/[0.03]">
      <div className="flex items-center gap-2 border-b border-blue-500/15 px-4 py-2.5 text-sm font-semibold text-foreground">
        <Facebook className="size-4 text-blue-500" /> โพสต์ Facebook อัตโนมัติ
      </div>

      <div className="space-y-3 p-4">
          {connected ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-blue-500/25 bg-blue-500/[0.06] px-2.5 py-1.5 text-[12px]">
              <Facebook className="size-3.5 shrink-0 text-blue-500" />
              <span className="text-muted-foreground">โพสต์ลงเพจ:</span>
              <span className="truncate font-semibold text-blue-600 dark:text-blue-300">{pageName || "—"}</span>
            </div>
          ) : (
            <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-300">
              <AlertTriangle className="size-3.5 shrink-0" />
              <span>ยังไม่ได้เชื่อมเพจ Facebook — กรอกเตรียมไว้/ดูตัวอย่างได้ แต่ต้องเชื่อมเพจที่หน้า <span className="font-semibold">เพจ &amp; ช่องทาง</span> ก่อนถึงจะโพสต์/ตั้งเวลาได้</span>
            </div>
          )}

          {/* published / error banner */}
          {fbPostedAt && !postError && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-600 dark:text-emerald-300">
              <span className="flex items-center gap-1"><Check className="size-3" /> โพสต์แล้ว {fmt(fbPostedAt)}</span>
              {link && <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline"><ExternalLink className="size-3" /> เปิดโพสต์</a>}
            </div>
          )}
          {postError && (
            <div className="flex items-start gap-1.5 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-600 dark:text-red-300">
              <AlertTriangle className="size-3.5 shrink-0" /> <span>โพสต์ล่าสุดล้มเหลว: {postError}</span>
            </div>
          )}

          {/* caption */}
          <div>
            <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">แคปชัน → ข้อความโพสต์ <span className="normal-case text-muted-foreground/70">(เว้นว่าง = ใช้หัวข้อ)</span></div>
            <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} onBlur={saveCaption} rows={4} placeholder={`ปล่อยว่างจะใช้หัวข้อ: “${title}”`} className="text-sm" />
            <div className="mt-1.5">
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <ImageIcon className="size-3" /> รูป → รูปในโพสต์ · {images.length} รูป {images.length > 0 && "(เรียงซ้าย→ขวา ตามนี้)"}
              </div>
              {images.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {images.map((url, i) => (
                    <div key={i} className="relative size-12 overflow-hidden rounded-md border border-tint/15 bg-tint/[0.03]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="size-full object-cover" />
                      <span className="absolute left-0 top-0 rounded-br bg-black/60 px-1 text-[9px] font-medium text-white">{i + 1}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-1 text-[9px] text-muted-foreground">ดึงจากไฟล์ดราฟต์เวอร์ชันล่าสุด (ถ้ามี) ไม่งั้นใช้ไฟล์แนบ — จัดลำดับด้วยการลากเรียงในส่วนดราฟต์/ไฟล์แนบ</p>
            </div>
          </div>

          {/* first comment (optional, auto-posted under the post) */}
          <div>
            <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">คอมเมนต์แรก → คอมเมนต์ใต้โพสต์ <span className="normal-case text-muted-foreground/70">(ไม่บังคับ)</span></div>
            <Textarea value={firstComment} onChange={(e) => setFirstComment(e.target.value)} onBlur={saveFirstComment} rows={2} placeholder="ลิงก์ / แฮชแท็ก ที่จะให้ระบบคอมเมนต์ใต้โพสต์อัตโนมัติ" className="text-sm" />
          </div>

          {/* pre-post checklist gate */}
          {checklistBlocked && (
            <div className="flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-300">
              <AlertTriangle className="size-3.5 shrink-0" />
              <span>เช็กลิสต์ “ตรวจก่อนโพสต์” ยังไม่ครบ ({checklistDone}/{checklistTotal}) — โพสต์/ตั้งเวลาไม่ได้จนกว่าจะติ๊กครบ</span>
            </div>
          )}

          {/* armed schedule */}
          {armed && publishAt && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-600 dark:text-amber-300">
              <span className="flex items-center gap-1"><CalendarClock className="size-3" /> ตั้งโพสต์อัตโนมัติ {fmt(publishAt)}</span>
              <button type="button" onClick={cancel} disabled={pending} className="inline-flex items-center gap-0.5 hover:underline"><X className="size-3" /> ยกเลิก</button>
            </div>
          )}

          {/* preview — always available (doesn't post) */}
          <Button type="button" size="sm" variant="outline" className="h-8 w-full gap-1.5" onClick={() => setPreviewOpen(true)}>
            <Eye className="size-3.5" /> ดูตัวอย่างโพสต์
          </Button>
          <PostPreview
            open={previewOpen}
            onClose={() => setPreviewOpen(false)}
            pageName={pageName}
            text={(caption.trim() || title).trim()}
            firstComment={firstComment.trim()}
            images={images}
            link={link}
          />

          {/* schedule controls */}
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">ตั้งเวลาโพสต์</div>
            <DateTimePicker value={when} onChange={(d) => setWhen(d ?? null)} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" className="h-8 flex-1 gap-1.5" onClick={schedule} disabled={pending || checklistBlocked || !connected}>
                <CalendarClock className="size-3.5" /> {armed ? "อัปเดตเวลา" : "ตั้งเวลาโพสต์"}
              </Button>
              <Button type="button" size="sm" className="h-8 flex-1 gap-1.5 bg-blue-600 hover:bg-blue-700" onClick={postNow} disabled={pending || checklistBlocked || !connected}>
                <Send className="size-3.5" /> โพสต์เลย
              </Button>
            </div>
          </div>

          {/* group share checklist — pick groups, then copy+open + tick when shared */}
          <div className="border-t border-tint/10 pt-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground">แชร์เข้ากลุ่ม</span>
              {selectedCount > 0 && (
                <span className="text-[10px] font-medium text-muted-foreground">แชร์แล้ว {doneCount}/{selectedCount}</span>
              )}
            </div>

            {channelGroups.length === 0 ? (
              <p className="text-[10px] text-muted-foreground">ยังไม่มีลิงก์กลุ่ม — ไปเพิ่มที่หน้า <span className="font-medium text-foreground">เพจ &amp; ช่องทาง</span> (ปุ่ม “กลุ่มที่จะแชร์”)</p>
            ) : (
              <div className="space-y-1">
                {channelGroups.map((cg, i) => {
                  const sel = groups.find((x) => x.url === cg.url);
                  const included = Boolean(sel);
                  return (
                    <div key={i} className={cn("flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition", included ? "border-blue-500/30 bg-blue-500/[0.05]" : "border-tint/15 bg-tint/[0.02]")}>
                      <button type="button" onClick={() => toggleInclude(cg)} disabled={pending} className="shrink-0 text-blue-500" title={included ? "เอาออกจากโพสต์นี้" : "เลือกแชร์โพสต์นี้เข้ากลุ่มนี้"}>
                        {included ? <CheckSquare className="size-4" /> : <Square className="size-4 text-muted-foreground" />}
                      </button>
                      <span className="min-w-0 flex-1 truncate text-foreground">{cg.name || cg.url}</span>
                      {included && (
                        <>
                          <button type="button" onClick={() => shareToGroup(cg.url)} className="inline-flex shrink-0 items-center gap-1 rounded-md border border-tint/15 px-1.5 py-0.5 text-[10px] text-muted-foreground hover:border-blue-500/40 hover:text-foreground" title="คัดลอกแคปชัน+ลิงก์ แล้วเปิดกลุ่ม">
                            <Copy className="size-3" /> ก็อป+เปิด <ExternalLink className="size-3" />
                          </button>
                          <button type="button" onClick={() => toggleDone(cg.url)} disabled={pending} className={cn("inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] transition", sel?.done ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "border border-tint/15 text-muted-foreground hover:text-foreground")} title="ทำเครื่องหมายว่าแชร์แล้ว">
                            <Check className="size-3" /> {sel?.done ? "แชร์แล้ว" : "ติ๊กแชร์"}
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <p className="mt-1 text-[10px] text-muted-foreground">Facebook โพสต์เข้ากลุ่มอัตโนมัติไม่ได้ — ติ๊กเลือกกลุ่ม แล้วกด “ก็อป+เปิด” ไปแปะเอง เสร็จแล้วติ๊กว่าแชร์แล้ว</p>
          </div>
        </div>
    </div>
  );
}

// Simulated Facebook post (modal) — mirrors the real mapping: page header,
// caption, FB-style image grid (in posting order), link, and first comment.
function PostPreview({
  open,
  onClose,
  pageName,
  text,
  firstComment,
  images,
  link,
}: {
  open: boolean;
  onClose: () => void;
  pageName: string | null;
  text: string;
  firstComment: string;
  images: string[];
  link: string | null;
}) {
  const initial = (pageName || "P").trim()[0]?.toUpperCase() ?? "P";
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle className="text-xs font-normal text-muted-foreground">ตัวอย่างโพสต์ (จำลอง — ของจริงอาจต่างเล็กน้อย)</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-1.5 px-4 pb-2 text-[12px]">
          <Facebook className="size-3.5 shrink-0 text-blue-500" />
          <span className="text-muted-foreground">จะโพสต์ลงเพจ</span>
          <span className="truncate font-semibold text-blue-600 dark:text-blue-300">{pageName || "—"}</span>
        </div>
        <div className="max-h-[72vh] overflow-y-auto px-4 pb-4">
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white text-black shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
            {/* header */}
            <div className="flex items-center gap-2 px-3 pt-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">{initial}</span>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[13px] font-semibold">{pageName || "เพจ"}</div>
                <div className="flex items-center gap-1 text-[11px] text-zinc-500">เพิ่งโพสต์ · <Globe className="size-3" /></div>
              </div>
            </div>
            {/* caption */}
            {text && <div className="whitespace-pre-wrap px-3 py-2 text-[14px] leading-snug">{text}</div>}
            {/* images */}
            {images.length > 0 && <PreviewImages images={images} />}
            {/* link */}
            {link && (
              <div className="mx-3 my-2 truncate rounded-md border border-zinc-200 px-2 py-1.5 text-[11px] text-blue-600 dark:border-zinc-700 dark:text-blue-400">{link}</div>
            )}
            {/* decorative action bar */}
            <div className="mt-1 flex items-center justify-around border-t border-zinc-200 py-1.5 text-[12px] text-zinc-500 dark:border-zinc-700">
              <span className="flex items-center gap-1"><ThumbsUp className="size-3.5" /> ถูกใจ</span>
              <span className="flex items-center gap-1"><MessageCircle className="size-3.5" /> คอมเมนต์</span>
              <span className="flex items-center gap-1"><Facebook className="size-3.5" /> แชร์</span>
            </div>
            {/* first comment */}
            {firstComment && (
              <div className="flex items-start gap-2 border-t border-zinc-200 px-3 py-2 dark:border-zinc-700">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">{initial}</span>
                <div className="min-w-0 rounded-2xl bg-zinc-100 px-3 py-1.5 dark:bg-zinc-800">
                  <div className="text-[12px] font-semibold">{pageName || "เพจ"}</div>
                  <div className="whitespace-pre-wrap text-[13px]">{firstComment}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Facebook-ish image collage (first 4 shown; rest collapse into "+N").
function PreviewImages({ images }: { images: string[] }) {
  const n = images.length;
  if (n === 1) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={images[0]} alt="" className="max-h-[420px] w-full object-cover" />;
  }
  const show = images.slice(0, 4);
  const extra = n - 4;
  return (
    <div className="grid grid-cols-2 gap-0.5">
      {show.map((url, i) => (
        <div key={i} className={cn("relative", n === 3 && i === 0 && "col-span-2")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className={cn("w-full object-cover", n === 3 && i === 0 ? "max-h-56" : "aspect-square")} />
          {extra > 0 && i === 3 && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/55 text-2xl font-bold text-white">+{extra}</div>
          )}
        </div>
      ))}
    </div>
  );
}
