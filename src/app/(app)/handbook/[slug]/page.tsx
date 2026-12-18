import { requireActiveUser } from "@/lib/auth-guard";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatThaiDate } from "@/lib/utils";
import { Clock, BookOpen, ArrowRight } from "lucide-react";
import { HandbookContent } from "@/components/handbook/handbook-content";
import { PageEditorDialog } from "@/components/handbook/page-editor-dialog";
import { DeletePageButton } from "@/components/handbook/delete-page-button";

function readingTime(text: string): number {
  const chars = text.length;
  return Math.max(1, Math.ceil(chars / 600));
}

export default async function HandbookPage({ params }: { params: Promise<{ slug: string }> }) {
  const session = await requireActiveUser();
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);
  const page = await prisma.knowledgePage.findUnique({ where: { slug } });
  if (!page || page.archived) notFound();

  const isAdmin = ["CEO", "ADMIN"].includes(session.user.role);

  const children = await prisma.knowledgePage.findMany({
    where: { parentId: page.id, archived: false },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    select: { id: true, slug: true, title: true, icon: true, plainText: true },
  });

  const minutes = readingTime(page.plainText ?? page.content ?? "");

  return (
    <article className="mx-auto max-w-3xl">
      <div className="relative mb-8 overflow-hidden rounded-2xl border border-tint/10 bg-gradient-to-br from-amber-500/[0.06] via-orange-500/[0.03] to-transparent p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-[radial-gradient(circle,_oklch(0.8_0.2_60_/_12%),_transparent_70%)]" />
        <div className="relative">
          {page.icon && !page.icon.startsWith("http") && (
            <div className="mb-3 text-5xl">{page.icon}</div>
          )}
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            {page.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" />
              อ่าน ~{minutes} นาที
            </span>
            <span className="text-muted-foreground">·</span>
            <span>อัพเดทล่าสุด {formatThaiDate(page.lastSyncedAt)}</span>
            {children.length > 0 && (
              <>
                <span className="text-muted-foreground">·</span>
                <span className="flex items-center gap-1">
                  <BookOpen className="size-3.5" />
                  {children.length} หน้าย่อย
                </span>
              </>
            )}
          </div>

          {isAdmin && (
            <div className="mt-4 flex flex-wrap gap-2">
              <PageEditorDialog
                mode="edit"
                initial={{ id: page.id, title: page.title, content: page.content, icon: page.icon }}
              />
              <PageEditorDialog mode="create" parentId={page.id} />
              <DeletePageButton id={page.id} title={page.title} />
            </div>
          )}
        </div>
      </div>

      {page.content ? (
        <HandbookContent content={page.content} />
      ) : (
        <p className="py-8 text-center italic text-muted-foreground">หน้านี้ยังไม่มีเนื้อหา</p>
      )}

      {children.length > 0 && (
        <section className="mt-12 border-t border-tint/10 pt-8">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            หน้าย่อยในหัวข้อนี้
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {children.map((c) => (
              <Link
                key={c.slug}
                href={`/handbook/${encodeURIComponent(c.slug)}`}
                className="group rounded-xl border border-tint/10 bg-tint/[0.02] p-4 transition-colors hover:border-tint/20 hover:bg-tint/[0.04]"
              >
                <div className="flex items-start gap-3">
                  {c.icon && !c.icon.startsWith("http") && (
                    <span className="text-2xl leading-none">{c.icon}</span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-semibold">{c.title}</h3>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </div>
                    {c.plainText && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
                        {c.plainText.slice(0, 140)}
                      </p>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
