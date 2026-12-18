"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user || !["CEO", "ADMIN"].includes(session.user.role)) {
    throw new Error("Forbidden");
  }
  return session.user;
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

const createSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().default(""),
  icon: z.string().max(8).optional().nullable(),
  parentId: z.string().nullable().optional(),
});

export async function createKnowledgePage(input: unknown) {
  await requireAdmin();
  const data = createSchema.parse(input);
  const fallback = Math.random().toString(36).slice(2, 8);
  const slugBase = slugify(data.title, fallback);

  // Ensure uniqueness
  let slug = slugBase;
  let attempt = 0;
  while (await prisma.knowledgePage.findUnique({ where: { slug } })) {
    attempt++;
    slug = `${slugBase}-${attempt}`;
    if (attempt > 20) { slug = `${slugBase}-${fallback}`; break; }
  }

  const maxOrder = await prisma.knowledgePage.aggregate({
    where: { parentId: data.parentId || null },
    _max: { order: true },
  });

  const page = await prisma.knowledgePage.create({
    data: {
      notionId: `native_${Math.random().toString(36).slice(2)}_${Date.now()}`,
      title: data.title,
      slug,
      icon: data.icon || null,
      content: data.content,
      plainText: stripMarkdown(data.content),
      parentId: data.parentId || null,
      order: (maxOrder._max.order ?? 0) + 1,
    },
  });
  revalidatePath("/handbook");
  revalidatePath(`/handbook/${slug}`);
  return page;
}

const updateSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  content: z.string(),
  icon: z.string().max(8).optional().nullable(),
});

export async function updateKnowledgePage(input: unknown) {
  await requireAdmin();
  const data = updateSchema.parse(input);

  await prisma.knowledgePage.update({
    where: { id: data.id },
    data: {
      title: data.title,
      content: data.content,
      plainText: stripMarkdown(data.content),
      icon: data.icon || null,
      lastSyncedAt: new Date(),
    },
  });
  revalidatePath("/handbook");
}

export async function deleteKnowledgePage(id: string) {
  await requireAdmin();
  // Delete descendants first (recursive via schema onDelete Cascade)
  await prisma.knowledgePage.delete({ where: { id } });
  revalidatePath("/handbook");
}

function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*_`>~]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 10_000);
}
