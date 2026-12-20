import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { ContentManager } from "@/components/content/content-manager";
import { parseTeamIds, sortTeamFirst } from "@/lib/content/team";

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ view?: string; status?: string; page?: string; platform?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const sp = await searchParams;

  const [rows, channels, pageRows, goalRows, allUsers, configRow] = await Promise.all([
    prisma.contentItem.findMany({
      orderBy: [{ publishAt: "desc" }, { createdAt: "desc" }],
      include: { channel: { select: { id: true, name: true, platform: true, pageId: true } } },
    }),
    prisma.channel.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, platform: true, pageId: true } }),
    prisma.contentPage.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, logoUrl: true, channels: { where: { active: true }, orderBy: { platform: "asc" }, select: { id: true, name: true, platform: true, pageId: true } } },
    }),
    prisma.contentGoal.findMany({ select: { pageId: true, channelId: true, postsPerWeek: true } }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
    prisma.contentConfig.findUnique({ where: { id: "singleton" }, select: { teamIds: true } }),
  ]);
  const teamUsers = sortTeamFirst(allUsers, parseTeamIds(configRow?.teamIds));
  // channel.pageId -> ชื่อเพจ (เพื่อโชว์ "เพจที่จะลง" บนการ์ด)
  const pageNameById = new Map(pageRows.map((p) => [p.id, p.name]));

  // refs is stored as a JSON array string
  const parseRefs = (s: string | null): string[] => {
    if (!s) return [];
    try { const a = JSON.parse(s); return Array.isArray(a) ? a.filter((x) => typeof x === "string") : []; } catch { return []; }
  };

  // group-share checklist progress (done/total) for the kanban badge
  const shareProgressOf = (s: string | null): { done: number; total: number } | null => {
    if (!s) return null;
    try { const a = JSON.parse(s); if (!Array.isArray(a) || a.length === 0) return null; return { done: a.filter((g) => g?.done).length, total: a.length }; } catch { return null; }
  };

  const items = rows.map((c) => ({
    id: c.id,
    title: c.title,
    channelId: c.channelId,
    channel: c.channel,
    pageName: c.channel?.pageId ? pageNameById.get(c.channel.pageId) ?? null : null,
    status: c.status,
    startAt: c.startAt ? c.startAt.toISOString() : null,
    publishAt: c.publishAt ? c.publishAt.toISOString() : null,
    link: c.link,
    refs: parseRefs(c.refs),
    brief: c.brief,
    note: c.note,
    responsibleId: c.responsibleId,
    doerId: c.doerId,
    reviewerId: c.reviewerId,
    posterId: c.posterId,
    shareProgress: shareProgressOf(c.shareGroups),
  }));

  return (
    <div className="space-y-6">
      <PageHeader title="คอนเทนต์" description="วางแผนและติดตามคอนเทนต์ที่จะลงแต่ละช่องทาง" />
      <ContentManager items={items} channels={channels} pages={pageRows} goals={goalRows} users={teamUsers} initialView={sp.view} initialStatus={sp.status} initialPage={sp.page} initialPlatform={sp.platform} />
    </div>
  );
}
