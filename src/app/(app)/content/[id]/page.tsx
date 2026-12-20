import { notFound, redirect } from "next/navigation";
import { ExternalLink, Clock, User2 } from "lucide-react";
import { ContentBackButton } from "@/components/content/back-button";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/content/platform-icon";
import { ContentDetailActions } from "@/components/content/content-detail-actions";
import { ContentAttachments } from "@/components/content/content-attachments";
import { ContentRefsEditor } from "@/components/content/content-refs-editor";
import { ContentDrafts } from "@/components/content/content-drafts";
import { ContentChecklist } from "@/components/content/content-checklist";
import { ContentComments } from "@/components/content/content-comments";
import { InlineText, InlineTextarea, InlineStatus, InlineDate, InlineChannel, InlineUser } from "@/components/content/content-inline";
import { parseTeamIds, sortTeamFirst } from "@/lib/content/team";
import { ContentNoteEditor } from "@/components/content/content-note-editor";
import { PublishPanel } from "@/components/content/publish-panel";
import { selectPostImages, checklistStatus } from "@/lib/content/publish";
import { PLATFORM_LABEL, STATUS_META } from "@/lib/content/meta";
import { cn, formatTime } from "@/lib/utils";

type FbGroupRow = { name: string; url: string };
function parseFbGroups(s: string | null | undefined): FbGroupRow[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.filter((g) => g && typeof g.name === "string" && typeof g.url === "string") : [];
  } catch {
    return [];
  }
}

// abbreviated B.E. year — "25 พ.ค. 69"
const dmy = (d: Date | string) => new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: "Asia/Bangkok" }).format(new Date(d));

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-[120px_1fr] sm:items-start sm:gap-3">
      <div className="pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="min-w-0 text-sm text-foreground">{children}</div>
    </div>
  );
}

const ASSIGNEE_FIELDS = [
  { field: "responsibleId", label: "ผู้รับผิดชอบ" },
  { field: "doerId", label: "ผู้ทำ" },
  { field: "reviewerId", label: "ผู้ตรวจงาน" },
  { field: "posterId", label: "ผู้โพสต์" },
] as const;

export default async function ContentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const userSel = { select: { id: true, name: true, image: true, email: true } };
  const [item, pageRows, allUsers, configRow] = await Promise.all([
    prisma.contentItem.findUnique({
      where: { id },
      include: {
        channel: { select: { id: true, name: true, platform: true, pageId: true, fbPageId: true, fbPageName: true, fbGroups: true } },
        createdBy: { select: { name: true, image: true, email: true } },
        responsible: userSel,
        doer: userSel,
        reviewer: userSel,
        poster: userSel,
        attachments: { orderBy: { createdAt: "asc" } },
        comments: { orderBy: { createdAt: "asc" }, include: { author: { select: { id: true, name: true, image: true, email: true } }, attachments: true } },
      },
    }),
    prisma.contentPage.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, logoUrl: true, channels: { where: { active: true }, orderBy: { platform: "asc" }, select: { id: true, name: true, platform: true, pageId: true } } },
    }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
    prisma.contentConfig.findUnique({ where: { id: "singleton" }, select: { teamIds: true } }),
  ]);
  if (!item) notFound();
  const users = sortTeamFirst(allUsers, parseTeamIds(configRow?.teamIds));

  const parseRefs = (s: string | null): string[] => {
    if (!s) return [];
    try { const a = JSON.parse(s); return Array.isArray(a) ? a.filter((x) => typeof x === "string") : []; } catch { return []; }
  };
  const refs = parseRefs(item.refs);
  const hrefOf = (u: string) => (u.startsWith("http") ? u : `https://${u}`);

  const linkHref = item.link ? hrefOf(item.link) : null;

  // split attachments: general files vs versioned drafts (comment files live on each comment)
  const fileAtts = item.attachments.filter((a) => a.kind === "file" && !a.commentId);
  const draftAtts = item.attachments
    .filter((a) => a.kind === "draft")
    .map((a) => ({ id: a.id, url: a.url, name: a.name, isImage: a.isImage, isVideo: a.isVideo, size: a.size, version: a.version, order: a.order, createdAt: a.createdAt.toISOString() }));
  const comments = item.comments.map((c) => ({
    id: c.id,
    body: c.body,
    createdAt: c.createdAt.toISOString(),
    author: c.author ? { name: c.author.name, image: c.author.image, email: c.author.email } : null,
    authorId: c.authorId,
    attachments: c.attachments.map((a) => ({ id: a.id, url: a.url, name: a.name, isImage: a.isImage, isVideo: a.isVideo })),
  }));
  const canModerate = ["CEO", "ADMIN", "MANAGER"].includes(session.user.role);

  // Facebook auto-post panel data
  const fbConnected = item.channel?.platform === "FACEBOOK" && Boolean(item.channel?.fbPageId);
  const fbImages = selectPostImages(item.attachments);
  const fbGroups = parseFbGroups(item.channel?.fbGroups);
  const fbShareGroups = (() => {
    if (!item.shareGroups) return [];
    try {
      const v = JSON.parse(item.shareGroups);
      return Array.isArray(v)
        ? v.filter((g) => g && typeof g.url === "string").map((g) => ({ url: g.url, name: typeof g.name === "string" ? g.name : "", done: Boolean(g.done) }))
        : [];
    } catch {
      return [];
    }
  })();
  const fbChecklist = checklistStatus(item.checklist);

  return (
    <div className="space-y-3">
      <ContentBackButton />

      {/* header */}
      <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <InlineText id={item.id} field="title" value={item.title} big placeholder="หัวข้อคอนเทนต์" />
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              {item.channel && (
                <span className="inline-flex items-center gap-1.5">
                  <PlatformIcon platform={item.channel.platform} /> {item.channel.name}
                  <span className="text-muted-foreground">· {PLATFORM_LABEL[item.channel.platform]}</span>
                </span>
              )}
              <span className="text-muted-foreground/50">·</span>
              <Badge variant="outline" className={cn(STATUS_META[item.status].cls)}>{STATUS_META[item.status].label}</Badge>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            {linkHref && (
              <a href={linkHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-tint/10 px-2.5 py-1.5 text-xs text-sky-600 dark:text-sky-300 hover:bg-tint/5">
                <ExternalLink className="size-3.5" /> เปิดโพสต์
              </a>
            )}
            <ContentDetailActions id={item.id} title={item.title} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* left: content body */}
        <div className="space-y-3 lg:col-span-2">
          <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">เนื้อหา</div>
            <div className="space-y-3 p-4">
              <Field label="บรีฟ / โจทย์">
                <InlineTextarea id={item.id} field="brief" value={item.brief} placeholder="— คลิกเพื่อเพิ่มบรีฟ/โจทย์ —" />
              </Field>
              <Field label="สคริปต์คลิป">
                <InlineTextarea id={item.id} field="script" value={item.script} placeholder="— คลิกเพื่อเขียนสคริปต์ (ฉาก/บทพูด/ช็อต) —" />
              </Field>
              <Field label="รายละเอียด">
                <ContentNoteEditor contentId={item.id} initial={item.note} />
              </Field>
              <Field label="ลิงก์โพสต์">
                <InlineText id={item.id} field="link" value={item.link} placeholder="— คลิกเพื่อใส่ลิงก์โพสต์ —" />
              </Field>
              <Field label="ลิงก์อ้างอิง">
                <ContentRefsEditor contentId={item.id} initial={refs} />
              </Field>
            </div>
          </div>

          <ContentDrafts contentId={item.id} initial={draftAtts} />

          <ContentAttachments
            contentId={item.id}
            initial={fileAtts.map((a) => ({ id: a.id, url: a.url, name: a.name, isImage: a.isImage, size: a.size }))}
          />

          <ContentComments contentId={item.id} initial={comments} currentUserId={session.user.id} canModerate={canModerate} people={users} />
        </div>

        {/* right: schedule & meta */}
        <div className="space-y-3">
          <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">เผยแพร่ & สถานะ</div>
            <div className="space-y-3 p-4 text-sm">
              <div><div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">ช่องทาง</div>
                <InlineChannel id={item.id} value={item.channelId} pages={pageRows} />
              </div>
              <div><div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">สถานะ</div>
                <InlineStatus id={item.id} value={item.status} />
              </div>
              <div><div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">วันที่เริ่ม</div><InlineDate id={item.id} field="startAt" value={item.startAt ? item.startAt.toISOString() : null} /></div>
              <div><div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">วันที่ลงโพสต์</div><InlineDate id={item.id} field="publishAt" value={item.publishAt ? item.publishAt.toISOString() : null} /></div>
            </div>
          </div>

          {item.channel?.platform === "FACEBOOK" && (
            <PublishPanel
              contentId={item.id}
              connected={fbConnected}
              pageName={item.channel.fbPageName ?? null}
              title={item.title}
              caption={item.caption}
              publishAt={item.publishAt ? item.publishAt.toISOString() : null}
              autoPublish={item.autoPublish}
              isScheduled={item.status === "SCHEDULED"}
              fbPostedAt={item.fbPostedAt ? item.fbPostedAt.toISOString() : null}
              postError={item.postError}
              link={item.link}
              images={fbImages}
              channelGroups={fbGroups}
              shareGroups={fbShareGroups}
              firstComment={item.firstComment}
              checklistDone={fbChecklist.done}
              checklistTotal={fbChecklist.total}
            />
          )}

          <div className="rounded-xl border border-tint/10 bg-tint/[0.02] p-4">
            <div className="mb-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">Google Drive ของงานนี้</div>
            <InlineText id={item.id} field="driveUrl" value={item.driveUrl} placeholder="— ใส่ลิงก์ Google Drive —" />
            {item.driveUrl && (
              <a href={hrefOf(item.driveUrl)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-tint/10 bg-tint/5 px-2.5 py-1.5 text-xs text-sky-600 dark:text-sky-300 hover:bg-tint/10">
                <ExternalLink className="size-3.5" /> เปิดใน Google Drive
              </a>
            )}
          </div>

          <ContentChecklist contentId={item.id} value={item.checklist} canEdit members={users} currentUserId={session.user.id} canOverride={canModerate} />

          <div className="rounded-xl border border-tint/10 bg-tint/[0.02]">
            <div className="border-b border-tint/10 px-4 py-2.5 text-sm font-semibold text-foreground">มอบหมายงาน</div>
            <div className="grid grid-cols-1 gap-3 p-4 text-sm sm:grid-cols-2">
              {ASSIGNEE_FIELDS.map((a) => (
                <div key={a.field}>
                  <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">{a.label}</div>
                  <InlineUser id={item.id} field={a.field} value={item[a.field]} users={users} />
                </div>
              ))}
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
