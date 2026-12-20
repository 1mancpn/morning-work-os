"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RichEditor } from "@/components/common/rich-editor";
import { RichText } from "@/components/common/rich-text";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { createNote, deleteNote } from "@/lib/actions/notes";
import { toast } from "sonner";
import { MessageSquareText, Plus, Trash2, Lock } from "lucide-react";
import { formatThaiDate, formatTime } from "@/lib/utils";

type Note = {
  id: string;
  content: string;
  actionItems: string | null;
  isPrivate: boolean;
  date: Date | string;
  authorId: string;
  author: { id: string; name: string | null; image: string | null } | null;
};

export function OneOnOneNotes({
  notes,
  targetUserId,
  canEdit,
}: {
  notes: Note[];
  targetUserId: string;
  canEdit: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [content, setContent] = useState("");
  const [actionItems, setActionItems] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  // RichEditor returns HTML ("<p></p>" when empty) — check for real text or an embedded image.
  const isBlank = (html: string) => !(html.replace(/<[^>]*>/g, "").trim().length > 0 || /<(img|a)\b/i.test(html));
  const contentEmpty = isBlank(content);

  const submit = () => {
    if (contentEmpty) return;
    start(async () => {
      try {
        await createNote({
          targetUserId,
          content,
          actionItems: isBlank(actionItems) ? null : actionItems,
          isPrivate,
        });
        toast.success("บันทึกแล้ว");
        setContent("");
        setActionItems("");
        setIsPrivate(false);
        setAdding(false);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const remove = (id: string) => {
    if (!confirm("ลบบันทึกนี้?")) return;
    start(async () => {
      try {
        await deleteNote(id);
        toast.success("ลบแล้ว");
        router.refresh();
      } catch {
        toast.error("ลบไม่ได้");
      }
    });
  };

  return (
    <Card className="border-tint/10 bg-tint/[0.02]">
      <CardContent className="p-0">
        <div className="flex items-center justify-between border-b border-tint/10 px-4 py-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquareText className="size-4" /> 1-on-1 Notes ({notes.length})
          </h3>
          {canEdit && !adding && (
            <Button size="sm" variant="outline" onClick={() => setAdding(true)} className="gap-1 border-tint/10 bg-tint/5">
              <Plus className="size-3.5" /> เพิ่มบันทึก
            </Button>
          )}
        </div>

        {canEdit && adding && (
          <div className="space-y-3 border-b border-tint/10 bg-tint/[0.02] p-4">
            <div className="space-y-1.5">
              <Label>บันทึก</Label>
              <RichEditor
                value={content}
                onChange={setContent}
                uploadUrl="/api/uploads/image"
                fileUploadUrl="/api/uploads/file"
                placeholder="หัวข้อที่คุย / feedback / เรื่องที่ต้องติดตาม — แนบรูปได้"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Action items (ไม่บังคับ)</Label>
              <RichEditor
                value={actionItems}
                onChange={setActionItems}
                uploadUrl="/api/uploads/image"
                fileUploadUrl="/api/uploads/file"
                placeholder="- ทำ A ให้เสร็จก่อนศุกร์ · คุยกับ B เรื่อง C"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={isPrivate} onCheckedChange={(v) => setIsPrivate(!!v)} />
              <Lock className="size-3 text-muted-foreground" />
              <span>ส่วนตัว (ซ่อนจากเจ้าของ)</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="outline" onClick={() => { setAdding(false); setContent(""); setActionItems(""); }}>
                ยกเลิก
              </Button>
              <Button size="sm" onClick={submit} disabled={pending || contentEmpty}>
                {pending ? "กำลังบันทึก..." : "บันทึก"}
              </Button>
            </div>
          </div>
        )}

        {notes.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">ยังไม่มีบันทึก 1-on-1</p>
        ) : (
          <div className="divide-y divide-tint/5">
            {notes.map((n) => (
              <div key={n.id} className="px-4 py-3">
                <div className="mb-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <Avatar className="size-5">
                    {n.author?.image && <AvatarImage src={n.author.image} />}
                    <AvatarFallback className="bg-muted text-[9px]">
                      {n.author?.name?.[0] ?? "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-muted-foreground">{n.author?.name ?? "—"}</span>
                  <span>·</span>
                  <span>{formatThaiDate(n.date)} {formatTime(n.date)}</span>
                  {n.isPrivate && (
                    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-[9px] text-amber-600 dark:text-amber-300">
                      <Lock className="mr-0.5 size-2.5" /> ส่วนตัว
                    </Badge>
                  )}
                  {canEdit && (
                    <button onClick={() => remove(n.id)} className="ml-auto text-muted-foreground hover:text-red-600 dark:text-red-400">
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>
                <RichText value={n.content} className="text-sm text-foreground" />
                {n.actionItems && (
                  <div className="mt-2 rounded border border-tint/5 bg-tint/[0.02] p-2 text-xs">
                    <div className="mb-0.5 font-semibold text-muted-foreground">Action Items</div>
                    <RichText value={n.actionItems} className="text-muted-foreground" />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
