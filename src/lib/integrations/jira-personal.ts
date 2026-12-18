import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { adfToPlainText, type AdfNode } from "@/lib/integrations/jira";

type JiraAttachment = {
  id: string;
  filename: string;
  mimeType?: string;
  size?: number;
  content: string; // authenticated URL
};

type JiraComment = {
  id: string;
  body?: AdfNode | null;
  author?: {
    displayName?: string;
    emailAddress?: string;
    avatarUrls?: Record<string, string>;
  } | null;
  created: string;
  updated?: string;
};

type JiraIssue = {
  key: string;
  fields: {
    summary: string;
    description?: AdfNode | null;
    duedate?: string | null;
    priority?: { name: string } | null;
    status?: { name?: string; statusCategory?: { key: string } } | null;
    assignee?: { emailAddress?: string } | null;
    reporter?: { displayName?: string; emailAddress?: string } | null;
    issuetype?: { name?: string } | null;
    labels?: string[] | null;
    project?: { key?: string; name?: string } | null;
    attachment?: JiraAttachment[] | null;
    comment?: {
      comments?: JiraComment[];
      maxResults?: number;
      total?: number;
    } | null;
  };
};

/**
 * Per-user Jira sync. Uses the user's own `jiraHost` / `jiraEmail` / `jiraToken`.
 * Returns number of synced issues. Safe to call from server actions and cron routes.
 */
export async function runPersonalJiraSync(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User not found");
  if (!user.jiraHost || !user.jiraEmail || !user.jiraToken) {
    throw new Error("ยังไม่ได้เชื่อม Jira");
  }

  const token = decrypt(user.jiraToken);
  const auth64 = Buffer.from(`${user.jiraEmail}:${token}`).toString("base64");

  const allIssues: JiraIssue[] = [];
  let nextPageToken: string | undefined = undefined;
  const MAX_PAGES = 10; // safety cap: up to 1000 issues per user per sync

  for (let page = 0; page < MAX_PAGES; page++) {
    const res: Response = await fetch(
      `https://${user.jiraHost}/rest/api/3/search/jql`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth64}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          jql: `(assignee = currentUser() OR reporter = currentUser()) AND updated >= -60d ORDER BY updated DESC`,
          maxResults: 100,
          ...(nextPageToken ? { nextPageToken } : {}),
          fields: [
            "summary",
            "description",
            "status",
            "priority",
            "duedate",
            "assignee",
            "reporter",
            "issuetype",
            "labels",
            "project",
            "attachment",
            "comment",
          ],
        }),
      },
    );
    if (!res.ok) throw new Error(`Jira API: ${res.status} ${await res.text()}`);
    const data = (await res.json()) as {
      issues?: JiraIssue[];
      nextPageToken?: string;
      isLast?: boolean;
    };
    if (data.issues?.length) allIssues.push(...data.issues);
    if (data.isLast || !data.nextPageToken) break;
    nextPageToken = data.nextPageToken;
  }

  let synced = 0;
  for (const issue of allIssues) {
    const prio = issue.fields.priority?.name?.toLowerCase();
    const priority =
      prio === "highest" || prio === "urgent"
        ? "URGENT"
        : prio === "high"
          ? "HIGH"
          : prio === "low" || prio === "lowest"
            ? "LOW"
            : "MEDIUM";
    const stKey = issue.fields.status?.statusCategory?.key;
    const status = stKey === "done" ? "DONE" : stKey === "indeterminate" ? "IN_PROGRESS" : "TODO";
    const description = buildDescription(issue);
    const taskId = `jira-${user.id}-${issue.key}`;

    await prisma.task.upsert({
      where: { id: taskId },
      create: {
        id: taskId,
        title: `[${issue.key}] ${issue.fields.summary}`,
        description,
        source: "JIRA",
        sourceRef: issue.key,
        priority,
        status,
        dueDate: issue.fields.duedate ? new Date(issue.fields.duedate) : null,
        assigneeId: user.id,
      },
      update: {
        title: `[${issue.key}] ${issue.fields.summary}`,
        description,
        priority,
        status,
        dueDate: issue.fields.duedate ? new Date(issue.fields.duedate) : null,
      },
    });

    await syncAttachments(taskId, issue.fields.attachment ?? []);
    await syncComments(taskId, issue.fields.comment?.comments ?? []);

    synced++;
  }

  await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: { jiraSyncedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "jira.sync",
        entity: "user",
        entityId: user.id,
        metadata: { synced },
      },
    }),
  ]);

  return synced;
}

async function syncAttachments(taskId: string, remote: JiraAttachment[]) {
  // Upsert each remote attachment; then remove any rows that aren't in remote anymore.
  const remoteIds = new Set(remote.map((a) => a.id));
  for (const a of remote) {
    const mime = a.mimeType ?? null;
    const isImage = !!mime && mime.startsWith("image/");
    const isVideo = !!mime && mime.startsWith("video/");
    await prisma.taskAttachment.upsert({
      where: { taskId_externalId: { taskId, externalId: a.id } },
      create: {
        taskId,
        source: "JIRA",
        externalId: a.id,
        filename: a.filename,
        mimeType: mime,
        size: a.size ?? null,
        isImage,
        isVideo,
        contentUrl: a.content,
      },
      update: {
        filename: a.filename,
        mimeType: mime,
        size: a.size ?? null,
        isImage,
        isVideo,
        contentUrl: a.content,
      },
    });
  }
  await prisma.taskAttachment.deleteMany({
    where: {
      taskId,
      source: "JIRA",
      ...(remoteIds.size > 0 ? { externalId: { notIn: Array.from(remoteIds) } } : {}),
    },
  });
}

async function syncComments(taskId: string, remote: JiraComment[]) {
  const remoteIds = new Set(remote.map((c) => c.id));
  for (const c of remote) {
    const body = adfToPlainText(c.body).trim();
    if (!body) continue;
    const avatar = c.author?.avatarUrls
      ? (c.author.avatarUrls["48x48"] ?? c.author.avatarUrls["32x32"] ?? null)
      : null;
    await prisma.taskComment.upsert({
      where: { taskId_externalId: { taskId, externalId: c.id } },
      create: {
        taskId,
        source: "JIRA",
        externalId: c.id,
        authorName: c.author?.displayName ?? null,
        authorEmail: c.author?.emailAddress ?? null,
        authorImage: avatar,
        body,
        remoteCreatedAt: new Date(c.created),
        remoteUpdatedAt: c.updated ? new Date(c.updated) : null,
      },
      update: {
        authorName: c.author?.displayName ?? null,
        authorImage: avatar,
        body,
        remoteUpdatedAt: c.updated ? new Date(c.updated) : null,
      },
    });
  }
  await prisma.taskComment.deleteMany({
    where: {
      taskId,
      source: "JIRA",
      ...(remoteIds.size > 0 ? { externalId: { notIn: Array.from(remoteIds) } } : {}),
    },
  });
}

function buildDescription(issue: JiraIssue): string | null {
  const parts: string[] = [];

  const body = adfToPlainText(issue.fields.description).trim();
  if (body) parts.push(body);

  const meta: string[] = [];
  if (issue.fields.issuetype?.name) meta.push(`Type: ${issue.fields.issuetype.name}`);
  if (issue.fields.status?.name) meta.push(`Status: ${issue.fields.status.name}`);
  if (issue.fields.labels && issue.fields.labels.length > 0) {
    meta.push(`Labels: ${issue.fields.labels.join(", ")}`);
  }
  if (issue.fields.reporter?.displayName) {
    meta.push(`Reporter: ${issue.fields.reporter.displayName}`);
  }
  if (meta.length > 0) parts.push(meta.join(" · "));

  const text = parts.join("\n\n").trim();
  if (!text) return null;
  return text.length > 4000 ? text.slice(0, 3997) + "..." : text;
}
