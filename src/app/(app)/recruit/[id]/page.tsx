import { notFound, redirect } from "next/navigation";
import { ExternalLink, Clock, User2, Hash, Play, Send, CalendarX2, Users } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { RecruitBackButton, RecruitDeleteButton } from "@/components/recruit/recruit-detail-actions";
import { RecruitAttachments } from "@/components/recruit/recruit-attachments";
import { InlineText, InlineTextarea, InlineStatus, InlineSource, InlineDate, InlineUser } from "@/components/recruit/recruit-inline";
import { STATUS_META, sourceDot } from "@/lib/recruit/meta";
import { cn, formatTime } from "@/lib/utils";

// "25 พ.ค. 69"
const dmy = (d: Date | string) => new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(d));

const hrefOf = (u: string) => (u.startsWith("http") ? u : `https://${u}`);

export default async function RecruitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "CEO" && session.user.role !== "ADMIN") redirect("/dashboard");

  const { id } = await params;
  const [item, users] = await Promise.all([
    prisma.recruitPost.findUnique({
      where: { id },
      include: {
        createdBy: { select: { name: true, image: true, email: true } },
        attachments: { orderBy: { order: "asc" } },
      },
    }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
  ]);
  if (!item) notFound();

  const linkHref = item.link ? hrefOf(item.link) : null;
  const atts = item.attachments.map((a) => ({ id: a.id, url: a.url, name: a.name, isImage: a.isImage, size: a.size }));

  return (
    <div className="space-y-3">
      <RecruitBackButton />

      {/* header */}
      <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <InlineText id={item.id} field="title" value={item.title} big placeholder="หัวข้อประกาศ" />
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className={cn("size-1.5 rounded-full", sourceDot(item.source))} /> {item.position || "— ยังไม่ระบุตำแหน่ง —"}</span>
              {item.headcount != null && <span className="inline-flex items-center gap-1"><Hash className="size-3" /> รับ {item.headcount}</span>}
              <span className="text-muted-foreground/50">·</span>
              <Badge variant="outline" className={cn(STATUS_META[item.status].cls)}>{STATUS_META[item.status].label}</Badge>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            {linkHref && (
              <a href={linkHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 px-2.5 py-1.5 text-xs text-sky-600 dark:text-sky-300 hover:bg-tint/5">
                <ExternalLink className="size-3.5" /> เปิดประกาศ
              </a>
            )}
            <RecruitDeleteButton id={item.id} title={item.title} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* left: รายละเอียดประกาศ + รูป/ไฟล์ */}
        <div className="space-y-3 lg:col-span-2">
          <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">รายละเอียดประกาศ</div>
            <div className="space-y-3 p-4">
              <Field label="ตำแหน่งงาน">
                <InlineText id={item.id} field="position" value={item.position} placeholder="— คลิกเพื่อใส่ตำแหน่ง —" />
              </Field>
              <Field label="จำนวนที่รับ">
                <InlineText id={item.id} field="headcount" value={item.headcount != null ? String(item.headcount) : null} placeholder="— ระบุจำนวน —" numeric />
              </Field>
              <Field label="รายละเอียดงาน / JD">
                <InlineTextarea id={item.id} field="jd" value={item.jd} rows={6} placeholder="— หน้าที่ คุณสมบัติ เงินเดือน สวัสดิการ … —" />
              </Field>
              <Field label="โน้ตเพิ่มเติม">
                <InlineTextarea id={item.id} field="note" value={item.note} rows={2} placeholder="— โน้ตภายใน —" />
              </Field>
              <Field label="ลิงก์ประกาศ">
                <InlineText id={item.id} field="link" value={item.link} placeholder="— คลิกเพื่อใส่ลิงก์ที่ลงแล้ว —" />
              </Field>
            </div>
          </div>

          <RecruitAttachments recruitId={item.id} initial={atts} />
        </div>

        {/* right: สถานะ & กำหนดการ & มอบหมาย */}
        <div className="space-y-3">
          <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">สถานะ & ช่องทาง</div>
            <div className="space-y-3 p-4 text-sm">
              <div><div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">สถานะ</div>
                <InlineStatus id={item.id} value={item.status} />
              </div>
              <div><div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">ช่องทางที่ลง</div>
                <InlineSource id={item.id} value={item.source} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">กำหนดการ</div>
            <div className="space-y-3 p-4 text-sm">
              <div><div className="mb-1 inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground"><Play className="size-3" /> วันเริ่มร่าง</div><InlineDate id={item.id} field="startAt" value={item.startAt ? item.startAt.toISOString() : null} /></div>
              <div><div className="mb-1 inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground"><Send className="size-3" /> วันลงประกาศ</div><InlineDate id={item.id} field="publishAt" value={item.publishAt ? item.publishAt.toISOString() : null} /></div>
              <div><div className="mb-1 inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground"><CalendarX2 className="size-3" /> วันปิดรับ</div><InlineDate id={item.id} field="closeAt" value={item.closeAt ? item.closeAt.toISOString() : null} /></div>
            </div>
          </div>

          <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="inline-flex w-full items-center gap-1.5 border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground"><Users className="size-4" /> ผู้ดูแลประกาศ</div>
            <div className="grid grid-cols-1 gap-3 p-4 text-sm sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">ผู้รับผิดชอบ</div>
                <InlineUser id={item.id} field="responsibleId" value={item.responsibleId} users={users} />
              </div>
              <div>
                <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">ผู้ตรวจ</div>
                <InlineUser id={item.id} field="reviewerId" value={item.reviewerId} users={users} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <User2 className="size-3.5" />
              สร้างโดย {item.createdBy?.name ?? item.createdBy?.email ?? "—"}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5"><Clock className="size-3.5" /> สร้าง {dmy(item.createdAt)} {formatTime(item.createdAt)}</div>
            <div className="mt-1 flex items-center gap-1.5"><Clock className="size-3.5" /> แก้ไขล่าสุด {dmy(item.updatedAt)} {formatTime(item.updatedAt)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-[120px_1fr] sm:items-start sm:gap-3">
      <div className="pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="min-w-0 text-sm text-foreground">{children}</div>
    </div>
  );
}
