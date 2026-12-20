import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { PageHeader } from "@/components/layout/page-header";
import { PagesManager, type FbPick, type Page } from "@/components/content/channel-manager";
import { ContentTeamManager } from "@/components/content/content-team-manager";
import { CONTENT_VAULT_ID, contentVaultClientView } from "@/lib/content/vault";
import { parseTeamIds } from "@/lib/content/team";
import { fbConfigured, type FbPage } from "@/lib/integrations/facebook";

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<{ fbpick?: string; fberror?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const sp = await searchParams;

  const [rawPages, vaultRow, configRow, allUsers] = await Promise.all([
    prisma.contentPage.findMany({
      orderBy: { name: "asc" },
      include: {
        channels: {
          orderBy: { createdAt: "asc" },
          include: { _count: { select: { contents: true } } },
        },
      },
    }),
    prisma.contentVault.findUnique({ where: { id: CONTENT_VAULT_ID }, select: { data: true } }),
    prisma.contentConfig.findUnique({ where: { id: "singleton" }, select: { teamIds: true } }),
    prisma.user.findMany({ where: { active: true, status: "APPROVED" }, orderBy: { name: "asc" }, select: { id: true, name: true, email: true, image: true } }),
  ]);

  // NEVER send the encrypted page token to the client — strip it here.
  const pages: Page[] = rawPages.map((p) => ({
    id: p.id,
    name: p.name,
    logoUrl: p.logoUrl,
    note: p.note,
    channels: p.channels.map((c) => ({
      id: c.id,
      pageId: c.pageId,
      name: c.name,
      platform: c.platform,
      handle: c.handle,
      logoUrl: c.logoUrl,
      url: c.url,
      note: c.note,
      active: c.active,
      fbPageId: c.fbPageId,
      fbPageName: c.fbPageName,
      fbGroups: c.fbGroups,
      _count: c._count,
    })),
  }));

  const vault = contentVaultClientView(vaultRow?.data);
  const teamIds = parseTeamIds(configRow?.teamIds);

  // Resolve the OAuth page-picker stash (set by the FB callback), if present.
  let fbPick: FbPick = null;
  if (sp.fbpick && ["CEO", "ADMIN"].includes(session.user.role)) {
    const raw = await redis.get(`fbpick:${sp.fbpick}`);
    if (raw) {
      const stash = JSON.parse(raw) as { channelId: string; userId: string; pages: FbPage[] };
      if (stash.userId === session.user.id) {
        const channel = pages.flatMap((p) => p.channels).find((c) => c.id === stash.channelId);
        fbPick = {
          pickKey: sp.fbpick,
          channelName: channel ? `${channel.name}` : "ช่องทาง",
          pages: stash.pages.map((pg) => ({ id: pg.id, name: pg.name })), // strip tokens
        };
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="เพจ & ช่องทาง" description="จัดการเพจ/แบรนด์ ช่องทางโซเชียล และรหัสผ่านของแต่ละช่องทาง (ตู้เซฟ PIN 6 หลัก)" />
      {sp.fberror && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">
          เชื่อม Facebook ไม่สำเร็จ: {decodeURIComponent(sp.fberror)}
        </p>
      )}
      <PagesManager pages={pages} vault={vault} fbPick={fbPick} fbReady={fbConfigured()} />
      <ContentTeamManager allUsers={allUsers} initial={teamIds} />
    </div>
  );
}
