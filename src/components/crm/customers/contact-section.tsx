"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Star, Phone, Mail, MessageCircle, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createContact, updateContact, deleteContact } from "@/lib/actions/crm-customers";
import { toast } from "sonner";

export type Contact = {
  id: string;
  name: string;
  title: string | null;
  phone: string | null;
  email: string | null;
  lineId: string | null;
  isPrimary: boolean;
  note: string | null;
};

export function ContactSection({ customerId, contacts }: { customerId: string; contacts: Contact[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);

  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [lineId, setLineId] = useState("");
  const [note, setNote] = useState("");
  const [isPrimary, setIsPrimary] = useState(false);

  const openDialog = (c: Contact | null) => {
    setEditing(c);
    setName(c?.name ?? "");
    setTitle(c?.title ?? "");
    setPhone(c?.phone ?? "");
    setEmail(c?.email ?? "");
    setLineId(c?.lineId ?? "");
    setNote(c?.note ?? "");
    setIsPrimary(c?.isPrimary ?? false);
    setOpen(true);
  };

  const submit = () => {
    if (!name.trim()) {
      toast.error("กรอกชื่อผู้ติดต่อ");
      return;
    }
    start(async () => {
      try {
        const payload = {
          customerId,
          name: name.trim(),
          title: title.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          lineId: lineId.trim() || null,
          note: note.trim() || null,
          isPrimary,
        };
        if (editing) await updateContact(editing.id, payload);
        else await createContact(payload);
        toast.success("บันทึกแล้ว");
        setOpen(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const setPrimary = (c: Contact) => {
    if (c.isPrimary) return;
    start(async () => {
      try {
        await updateContact(c.id, {
          customerId,
          name: c.name,
          title: c.title,
          phone: c.phone,
          email: c.email,
          lineId: c.lineId,
          note: c.note,
          isPrimary: true,
        });
        toast.success("ตั้งเป็นผู้ติดต่อหลักแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const del = (c: Contact) => {
    if (!confirm(`ลบผู้ติดต่อ "${c.name}"?`)) return;
    start(async () => {
      try {
        await deleteContact(c.id);
        toast.success("ลบแล้ว");
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">ผู้ติดต่อ ({contacts.length})</h2>
        <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => openDialog(null)}>
          <Plus className="size-4" /> เพิ่มผู้ติดต่อ
        </Button>
      </div>

      {contacts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-6 text-center text-xs text-muted-foreground">ยังไม่มีผู้ติดต่อ</p>
      ) : (
        <div className="space-y-2">
          {contacts.map((c) => (
            <div key={c.id} className="flex items-start justify-between gap-3 rounded-xl border border-tint/10 bg-tint/[0.02] p-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <UserRound className="size-3.5 text-muted-foreground" /> {c.name}
                  </span>
                  {c.title && <span className="text-[11px] text-muted-foreground">{c.title}</span>}
                  {c.isPrimary && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-600 dark:text-amber-300">
                      <Star className="size-3" /> ผู้ติดต่อหลัก
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  {c.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" /> {c.phone}</span>}
                  {c.email && <span className="inline-flex items-center gap-1"><Mail className="size-3" /> {c.email}</span>}
                  {c.lineId && <span className="inline-flex items-center gap-1"><MessageCircle className="size-3" /> {c.lineId}</span>}
                </div>
                {c.note && <p className="text-[11px] text-muted-foreground">{c.note}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {!c.isPrimary && (
                  <button type="button" onClick={() => setPrimary(c)} disabled={pending} title="ตั้งเป็นหลัก" className="rounded-md p-1.5 text-muted-foreground transition hover:bg-tint/5 hover:text-amber-500">
                    <Star className="size-4" />
                  </button>
                )}
                <button type="button" onClick={() => openDialog(c)} disabled={pending} title="แก้ไข" className="rounded-md p-1.5 text-muted-foreground transition hover:bg-tint/5 hover:text-foreground">
                  <Pencil className="size-4" />
                </button>
                <button type="button" onClick={() => del(c)} disabled={pending} title="ลบ" className="rounded-md p-1.5 text-muted-foreground transition hover:bg-tint/5 hover:text-rose-500">
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "แก้ไขผู้ติดต่อ" : "เพิ่มผู้ติดต่อ"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">ชื่อ</div>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อผู้ติดต่อ" autoFocus />
              </div>
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">ตำแหน่ง</div>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น ฝ่ายจัดซื้อ" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">โทรศัพท์</div>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0xx-xxx-xxxx" />
              </div>
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">อีเมล</div>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
              </div>
              <div>
                <div className="mb-1 text-[11px] text-muted-foreground">LINE ID</div>
                <Input value={lineId} onChange={(e) => setLineId(e.target.value)} placeholder="@line" />
              </div>
            </div>
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">โน้ต</div>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="โน้ตเพิ่มเติม (ไม่บังคับ)" />
            </div>
            <Label className="flex w-fit cursor-pointer items-center gap-2 text-xs font-normal text-muted-foreground">
              <Checkbox checked={isPrimary} onCheckedChange={(v) => setIsPrimary(v === true)} />
              ตั้งเป็นผู้ติดต่อหลัก
            </Label>
          </div>
          <DialogFooter>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)} disabled={pending}>ยกเลิก</Button>
            <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
