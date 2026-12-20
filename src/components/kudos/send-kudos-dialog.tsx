"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PartyPopper } from "lucide-react";
import { sendKudos } from "@/lib/actions/kudos";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const EMOJIS = ["🎉", "🙌", "💪", "🔥", "⭐", "❤️", "👏", "🏆", "🚀"];

export function SendKudosDialog({ toUserId, toName }: { toUserId: string; toName: string | null }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [emoji, setEmoji] = useState("🎉");
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = () => {
    if (!message.trim()) return;
    start(async () => {
      try {
        await sendKudos({ toUserId, message: message.trim(), emoji });
        toast.success(`ส่งข้อความชื่นชมให้ ${toName ?? "เพื่อน"} แล้ว!`);
        setMessage("");
        setOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-1.5 border-amber-500/30 bg-amber-500/5 text-amber-600 dark:text-amber-300 hover:bg-amber-500/10">
          <PartyPopper className="size-3.5" /> ส่งชื่นชม
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>ส่งชื่นชมให้ {toName ?? "เพื่อน"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>อารมณ์</Label>
            <div className="flex flex-wrap gap-1.5">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  onClick={() => setEmoji(e)}
                  className={cn(
                    "size-10 rounded-lg border text-xl transition",
                    emoji === e ? "border-amber-500/50 bg-amber-500/10 scale-110" : "border-tint/10 hover:border-tint/20",
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="msg">ข้อความ</Label>
            <Textarea
              id="msg"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              placeholder="ชื่นชมเรื่องอะไร? เช่น ทำงานเสร็จเร็วมาก ช่วยทีมตลอด แก้บั๊กได้รวดเร็ว..."
              maxLength={500}
            />
            <div className="text-right text-[10px] text-muted-foreground">{message.length}/500</div>
          </div>
          <Button onClick={submit} disabled={pending || !message.trim()} className="w-full gap-1.5">
            <PartyPopper className="size-4" />
            {pending ? "กำลังส่ง..." : "ส่ง"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
