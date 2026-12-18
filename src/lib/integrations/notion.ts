import { Client } from "@notionhq/client";
import { NotionToMarkdown } from "notion-to-md";
import { prisma } from "@/lib/prisma";

function getClient() {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error("NOTION_TOKEN not set");
  return new Client({ auth: token });
}

function slugify(s: string, fallback: string) {
  const base = s
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
  return base || fallback;
}

function stripMd(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`>~]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 10_000);
}

function readTitle(props: Record<string, unknown>): string {
  for (const v of Object.values(props)) {
    const p = v as { type?: string; title?: Array<{ plain_text?: string }> };
    if (p?.type === "title" && Array.isArray(p.title)) {
      return p.title.map((t) => t.plain_text ?? "").join("").trim();
    }
  }
  return "Untitled";
}

type PageMeta = {
  id: string;
  title: string;
  icon?: string;
  coverUrl?: string;
};

async function fetchPageMeta(notion: Client, pageId: string): Promise<PageMeta> {
  const page = await notion.pages.retrieve({ page_id: pageId });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = page as any;
  const title =
    p.properties ? readTitle(p.properties) : p.child_page?.title ?? "Untitled";
  const icon = p.icon?.emoji ?? p.icon?.external?.url ?? p.icon?.file?.url ?? undefined;
  const coverUrl = p.cover?.external?.url ?? p.cover?.file?.url ?? undefined;
  return { id: pageId, title, icon, coverUrl };
}

async function fetchChildPageIds(notion: Client, blockId: string): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  do {
    const res = await notion.blocks.children.list({ block_id: blockId, start_cursor: cursor, page_size: 100 });
    for (const b of res.results as Array<{ type?: string; id?: string }>) {
      if (b.type === "child_page" && b.id) out.push(b.id);
    }
    cursor = res.has_more ? res.next_cursor ?? undefined : undefined;
  } while (cursor);
  return out;
}

function normalizeId(id: string) {
  return id.replace(/-/g, "").toLowerCase();
}

export async function syncNotionFromRoot(rootIdRaw: string, maxDepth = 4) {
  const notion = getClient();
  const n2m = new NotionToMarkdown({ notionClient: notion });
  const rootId = normalizeId(rootIdRaw);

  const visited = new Set<string>();
  const seenDbIds = new Set<string>(); // KnowledgePage.id visited this sync

  type Job = { notionId: string; parentDbId: string | null; depth: number; order: number };
  const queue: Job[] = [{ notionId: rootId, parentDbId: null, depth: 0, order: 0 }];

  let synced = 0;

  while (queue.length) {
    const job = queue.shift()!;
    if (visited.has(job.notionId)) continue;
    visited.add(job.notionId);

    let meta: PageMeta;
    try {
      meta = await fetchPageMeta(notion, job.notionId);
    } catch (e) {
      console.error("notion fetch meta fail:", job.notionId, e);
      continue;
    }

    // Convert blocks to markdown
    let markdown = "";
    let plainText = "";
    try {
      const mdBlocks = await n2m.pageToMarkdown(job.notionId);
      const mdString = n2m.toMarkdownString(mdBlocks);
      markdown = typeof mdString === "string" ? mdString : mdString.parent ?? "";
      plainText = stripMd(markdown);
    } catch (e) {
      console.error("notion markdown fail:", job.notionId, e);
    }

    // Upsert
    const slugBase = slugify(meta.title, meta.id.slice(0, 8));
    let slug = slugBase;
    let attempt = 0;
    // Ensure unique slug
    while (true) {
      const conflict = await prisma.knowledgePage.findFirst({
        where: { slug, notionId: { not: meta.id } },
        select: { id: true },
      });
      if (!conflict) break;
      attempt++;
      slug = `${slugBase}-${attempt}`;
      if (attempt > 20) { slug = `${slugBase}-${meta.id.slice(0, 6)}`; break; }
    }

    const saved = await prisma.knowledgePage.upsert({
      where: { notionId: meta.id },
      create: {
        notionId: meta.id,
        parentId: job.parentDbId,
        title: meta.title,
        slug,
        icon: meta.icon,
        coverUrl: meta.coverUrl,
        content: markdown,
        plainText,
        order: job.order,
        archived: false,
      },
      update: {
        parentId: job.parentDbId,
        title: meta.title,
        icon: meta.icon,
        coverUrl: meta.coverUrl,
        content: markdown,
        plainText,
        order: job.order,
        archived: false,
        lastSyncedAt: new Date(),
      },
    });
    seenDbIds.add(saved.id);
    synced++;

    // Find child pages (if not beyond depth)
    if (job.depth < maxDepth) {
      try {
        const childIds = await fetchChildPageIds(notion, job.notionId);
        childIds.forEach((cid, idx) => {
          queue.push({ notionId: normalizeId(cid), parentDbId: saved.id, depth: job.depth + 1, order: idx });
        });
      } catch (e) {
        console.error("notion children fail:", job.notionId, e);
      }
    }
  }

  // Archive pages that are no longer reachable from root
  const rootPage = await prisma.knowledgePage.findUnique({ where: { notionId: rootId } });
  if (rootPage) {
    await prisma.knowledgePage.updateMany({
      where: { id: { notIn: [...seenDbIds] } },
      data: { archived: true },
    });
  }

  return { synced, archived: 0 };
}

export async function getRootPage() {
  return prisma.knowledgePage.findFirst({
    where: { archived: false, parentId: null },
    orderBy: { order: "asc" },
  });
}

export async function getPageTree() {
  const pages = await prisma.knowledgePage.findMany({
    where: { archived: false },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    select: { id: true, notionId: true, title: true, slug: true, icon: true, parentId: true },
  });
  return pages;
}
