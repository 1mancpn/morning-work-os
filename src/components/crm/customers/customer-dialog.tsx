"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, Building2, Hash, MapPin, Phone, Mail, Globe, GitBranch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UserMultiSelect } from "@/components/admin/user-multi-select";
import { createCustomer, updateCustomer } from "@/lib/actions/crm-customers";
import { SOURCE_ORDER, SOURCE_LABEL, sourceDot } from "@/lib/crm/crm-meta";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export type UserLite = { id: string; name: string | null; email: string; image: string | null };

export type CustomerInput = {
  id: string;
  name: string;
  legalName: string | null;
  taxId: string | null;
  branch: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  source: string;
  note: string | null;
  ownerId: string | null;
};

export function CustomerDialog({
  mode,
  initial,
  users,
  trigger,
}: {
  mode: "create" | "edit";
  initial?: CustomerInput | null;
  users: UserLite[];
  trigger?: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [branch, setBranch] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [source, setSource] = useState("OTHER");
  const [note, setNote] = useState("");
  const [ownerId, setOwnerId] = useState<string | null>(null);

  // เซ็ตค่าฟอร์มทุกครั้งที่เปิด (รองรับทั้ง create/edit)
  const [lastOpen, setLastOpen] = useState(false);
  if (open && !lastOpen) {
    setLastOpen(true);
    setName(initial?.name ?? "");
    setLegalName(initial?.legalName ?? "");
    setTaxId(initial?.taxId ?? "");
    setBranch(initial?.branch ?? "");
    setAddress(initial?.address ?? "");
    setPhone(initial?.phone ?? "");
    setEmail(initial?.email ?? "");
    setWebsite(initial?.website ?? "");
    setSource(initial?.source ?? "OTHER");
    setNote(initial?.note ?? "");
    setOwnerId(initial?.ownerId ?? null);
  }
  if (!open && lastOpen) setLastOpen(false);

  const submit = () => {
    if (!name.trim()) {
      toast.error("กรอกชื่อลูกค้า");
      return;
    }
    start(async () => {
      try {
        const payload = {
          name: name.trim(),
          legalName: legalName.trim() || null,
          taxId: taxId.trim() || null,
          branch: branch.trim() || null,
          address: address.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          website: website.trim() || null,
          source,
          note: note.trim() || null,
          ownerId,
        };
        if (mode === "edit" && initial) await updateCustomer(initial.id, payload);
        else await createCustomer(payload);
        toast.success("บันทึกแล้ว");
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
        {trigger ?? (
          <Button type="button" size="sm" className="gap-1.5">
            <Plus className="size-4" /> เพิ่มลูกค้า
          </Button>
        )}
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] overflow-y-auto overflow-x-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{mode === "edit" ? "แก้ไขลูกค้า" : "เพิ่มลูกค้า"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Building2 className="size-3" /> ชื่อลูกค้า</div>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น บริษัท ตัวอย่าง จำกัด / คุณสมชาย" autoFocus />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">ชื่อจดทะเบียน (นิติบุคคล)</div>
              <Input value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="ชื่อบนใบกำกับภาษี" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Hash className="size-3" /> เลขผู้เสียภาษี (13 หลัก)</div>
              <Input value={taxId} onChange={(e) => setTaxId(e.target.value)} inputMode="numeric" maxLength={20} placeholder="0000000000000" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><GitBranch className="size-3" /> สาขา</div>
              <Input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="สำนักงานใหญ่ / สาขา 00001" />
            </div>
            <div>
              <div className="mb-1 text-[11px] text-muted-foreground">ช่องทางที่เข้ามา</div>
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SOURCE_ORDER.map((s) => (
                    <SelectItem key={s} value={s}>
                      <span className="inline-flex items-center gap-1.5">
                        <span className={cn("size-1.5 rounded-full", sourceDot(s))} /> {SOURCE_LABEL[s]}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><MapPin className="size-3" /> ที่อยู่ (สำหรับออกใบกำกับภาษี)</div>
            <Textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={3} placeholder="เลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์" />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Phone className="size-3" /> โทรศัพท์</div>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0xx-xxx-xxxx" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Mail className="size-3" /> อีเมล</div>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
            </div>
            <div>
              <div className="mb-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Globe className="size-3" /> เว็บไซต์</div>
              <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." />
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] text-muted-foreground">ผู้ดูแลลูกค้า</div>
            <UserMultiSelect
              users={users}
              value={ownerId ? [ownerId] : []}
              onChange={(vals) => setOwnerId(vals.length ? vals[vals.length - 1] : null)}
              valueKey="id"
              collapsible
              placeholder="เลือกผู้ดูแล"
            />
          </div>

          <div>
            <div className="mb-1 text-[11px] text-muted-foreground">โน้ตเพิ่มเติม</div>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="โน้ตภายใน (ไม่บังคับ)" />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)} disabled={pending}>ยกเลิก</Button>
          <Button type="button" size="sm" onClick={submit} disabled={pending}>{pending ? "กำลังบันทึก..." : "บันทึก"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
