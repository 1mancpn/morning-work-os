"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Share2 as Facebook, Link2, Unlink, Check, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { saveFacebookPageConnection, disconnectFacebookChannel, setChannelFbGroups } from "@/lib/actions/content-social";
import { toast } from "sonner";

export type FbGroup = { name: string; url: string };

// Compact per-channel Facebook control shown on FACEBOOK channel rows.
export function FacebookChannelButton({
  channelId,
  fbPageId,
  fbPageName,
  fbGroups,
  fbReady,
}: {
  channelId: string;
  fbPageId: string | null;
  fbPageName: string | null;
  fbGroups: string | null;
  fbReady: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [groupsOpen, setGroupsOpen] = useState(false);
  const connected = Boolean(fbPageId);

  const disconnect = () => {
    if (!confirm("ยกเลิกการเชื่อม Facebook Page ของช่องทางนี้?")) return;
    start(async () => {
      try {
        await disconnectFacebookChannel(channelId);
        toast.success("ยกเลิกการเชื่อมแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-blue-500/20 bg-blue-500/[0.04] px-2.5 py-1.5">
      <Facebook className="size-4 shrink-0 text-blue-500" />
      {connected ? (
        <>
          <span className="flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-300">
            <Check className="size-3" /> เชื่อมแล้ว: {fbPageName || fbPageId}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <Button type="button" size="sm" variant="ghost" className="h-6 gap-1 px-1.5 text-[11px]" onClick={() => setGroupsOpen(true)}>
              <Users className="size-3" /> กลุ่มที่จะแชร์
            </Button>
            <Button type="button" size="sm" variant="ghost" className="h-6 gap-1 px-1.5 text-[11px] text-red-600 dark:text-red-400" onClick={disconnect} disabled={pending}>
              <Unlink className="size-3" /> ยกเลิก
            </Button>
          </div>
        </>
      ) : fbReady ? (
        <>
          <span className="text-[11px] text-muted-foreground">ยังไม่ได้เชื่อมเพจ — ตั้งโพสต์อัตโนมัติไม่ได้</span>
          <a
            href={`/api/integrations/facebook/connect?channelId=${channelId}`}
            className="ml-auto inline-flex h-6 items-center gap-1 rounded-md bg-blue-600 px-2 text-[11px] font-medium text-white hover:bg-blue-700"
          >
            <Link2 className="size-3" /> เชื่อม Facebook
          </a>
        </>
      ) : (
        <span className="text-[11px] text-muted-foreground">ยังไม่ได้ตั้งค่า Facebook App ในระบบ (รอ admin ใส่ FB_APP_ID / FB_APP_SECRET)</span>
      )}
      <GroupsDialog
        open={groupsOpen}
        onClose={() => setGroupsOpen(false)}
        channelId={channelId}
        initial={fbGroups}
      />
    </div>
  );
}

function GroupsDialog({ open, onClose, channelId, initial }: { open: boolean; onClose: () => void; channelId: string; initial: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const parse = (): FbGroup[] => {
    try {
      const v = JSON.parse(initial || "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  const [rows, setRows] = useState<FbGroup[]>(parse);

  const save = () => {
    const clean = rows.filter((r) => r.url.trim()); // ต้องมีแค่ลิงก์
    start(async () => {
      try {
        await setChannelFbGroups(channelId, clean);
        toast.success("บันทึกกลุ่มแล้ว");
        router.refresh();
        onClose();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-lg">
        <DialogHeader><DialogTitle>กลุ่ม Facebook ที่จะแชร์โพสต์เข้าไป</DialogTitle></DialogHeader>
        <p className="text-[11px] text-muted-foreground">
          Facebook ปิด API โพสต์เข้ากลุ่มแล้ว (2024) — รายการนี้ใช้เป็น “ตัวช่วยแชร์มือ”: หลังโพสต์ขึ้นเพจ ระบบจะมีปุ่มคัดลอกข้อความ + เปิดกลุ่มให้แปะเอง
        </p>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Input value={r.name} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="ชื่อกลุ่ม" className="h-8 text-xs" />
              <Input value={r.url} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://facebook.com/groups/..." className="h-8 flex-1 text-xs" />
              <button type="button" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} className="px-1 text-muted-foreground hover:text-red-600">✕</button>
            </div>
          ))}
          <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => setRows((rs) => [...rs, { name: "", url: "" }])}>+ เพิ่มกลุ่ม</Button>
        </div>
        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={onClose} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={save} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Page-picker shown after the OAuth callback (URL has ?fbpick=<key>).
export function FacebookPickDialog({
  pick,
}: {
  pick: { pickKey: string; channelName: string; pages: { id: string; name: string }[] } | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(Boolean(pick));

  if (!pick) return null;

  const choose = (pageId: string) => {
    start(async () => {
      try {
        const res = await saveFacebookPageConnection(pick.pickKey, pageId);
        toast.success(`เชื่อมเพจ “${res.pageName}” แล้ว`);
        setOpen(false);
        router.replace("/content/channels");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const close = () => {
    setOpen(false);
    router.replace("/content/channels");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent aria-describedby={undefined} className="sm:max-w-md">
        <DialogHeader><DialogTitle>เลือกเพจสำหรับช่องทาง “{pick.channelName}”</DialogTitle></DialogHeader>
        <div className="space-y-1.5">
          {pick.pages.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={pending}
              onClick={() => choose(p.id)}
              className="flex w-full items-center gap-2 rounded-lg border border-tint/15 bg-tint/[0.03] px-3 py-2 text-left text-sm text-foreground transition hover:border-blue-500/40 hover:bg-blue-500/[0.06] disabled:opacity-50"
            >
              <Facebook className="size-4 text-blue-500" />
              <span className="flex-1 truncate">{p.name}</span>
              <span className="text-[10px] text-muted-foreground">{p.id}</span>
            </button>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={close} disabled={pending}>ปิด</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
