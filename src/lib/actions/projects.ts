"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { actionSession } from "@/lib/auth-guard";
import { ProjectStatus } from "@prisma/client";
import { canManageBoards } from "@/lib/projects/board-access";
import { DEFAULT_BOARD_SEED } from "@/lib/projects/boards";
import { notifyProjectSelection } from "@/lib/projects/notify";
import { getProjectAccess, ALL_CAPS, DEFAULT_MEMBER_CAPS, type ProjectCap } from "@/lib/projects/access";

async function requireAdmin() {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!["CEO", "ADMIN", "MANAGER"].includes(session.user.role)) throw new Error("Forbidden");
  return session.user;
}

// ใครตั้งค่าสิทธิ์/สมาชิก/การมองเห็นแท็บของโปรเจกต์ได้: ผู้บริหาร, เจ้าของ, หรือสมาชิกที่มี member.manage
async function assertCanManageAccess(projectId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const access = await getProjectAccess(projectId, session.user.id, session.user.role);
  if (!access || !access.canManagePerms) throw new Error("เฉพาะผู้บริหาร/เจ้าของโปรเจกต์เท่านั้น");
  return session.user;
}

const projectSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(40).regex(/^[a-z0-9-]+$/, "slug ต้องเป็นตัวพิมพ์เล็ก/ตัวเลข/ขีด"),
  description: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  status: z.nativeEnum(ProjectStatus).default("ACTIVE"),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  teamId: z.string().optional().nullable(),
  ownerId: z.string().optional().nullable(),
  memberIds: z.array(z.string()).optional(),
});

export async function createProject(input: unknown) {
  const admin = await requireAdmin();
  const data = projectSchema.parse(input);
  const project = await prisma.project.create({
    data: {
      name: data.name,
      slug: data.slug,
      description: data.description,
      color: data.color,
      status: data.status,
      startDate: data.startDate ? new Date(data.startDate) : null,
      endDate: data.endDate ? new Date(data.endDate) : null,
      teamId: data.teamId || null,
      ownerId: data.ownerId || null,
      members: data.memberIds?.length
        ? { connect: data.memberIds.map((id) => ({ id })) }
        : undefined,
      boards: { create: DEFAULT_BOARD_SEED.map((b, i) => ({ key: b.key, label: b.label, color: b.color, order: i })) },
    },
  });
  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.project.create", entity: "project", entityId: project.id, metadata: { name: project.name } },
  });
  await notifyProjectSelection({ userIds: data.memberIds ?? [], actorId: admin.id, actorName: admin.name ?? "บางคน", projectName: project.name, slug: project.slug, subject: "คุณถูกเพิ่มเข้าโปรเจกต์", verb: "เพิ่มคุณเข้าโปรเจกต์" });
  revalidatePath("/admin/projects");
  revalidatePath("/projects");
  revalidatePath("/ceo");
  return project;
}

// แก้เนื้อหาโปรเจกต์ (โน้ต/ประชุม/golive/deploy/phase) ได้ไหม — สมาชิกต้องมี doc.edit (ค่า default มีให้)
async function canEditProject(projectId: string, userId: string, role: string) {
  const access = await getProjectAccess(projectId, userId, role);
  return !!access && access.caps.has("doc.edit");
}

// Collect every reviewer id referenced in a Go-live (array of items) or Deploy
// (array of rounds with pre/post) JSON string.
// Set of "itemId::reviewerId" pairs — diffing at the item level (not a flat set of
// ids) so a person is notified whenever they're added to a NEW checklist item, even
// if they already review another item in the same doc.
function reviewerPairsOf(field: "golive" | "deploys", value: string | null): Set<string> {
  const pairs = new Set<string>();
  if (!value) return pairs;
  try {
    const a = JSON.parse(value);
    if (!Array.isArray(a)) return pairs;
    const fromItems = (items: unknown) => {
      if (!Array.isArray(items)) return;
      for (const it of items) {
        const itemId = (it?.id as string) ?? "";
        for (const r of (it?.reviewers ?? [])) if (r?.id) pairs.add(`${itemId}::${r.id as string}`);
      }
    };
    if (field === "golive") fromItems(a);
    else for (const round of a) { fromItems(round?.pre); fromItems(round?.post); }
  } catch {}
  return pairs;
}

export async function setProjectPhase(projectId: string, phase: "DEV" | "GOLIVE" | "MA") {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!(await canEditProject(projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  if (!["DEV", "GOLIVE", "MA"].includes(phase)) throw new Error("Invalid phase");
  // goLiveAt is only a fallback stamp for projects with no Go-Live task (see @/lib/projects/golive).
  // Stamp it the first time it reaches Go-live; clear it if the project drops back to DEV,
  // so a temporary GOLIVE toggle doesn't leave a stale "went live" timestamp behind.
  const cur = await prisma.project.findUnique({ where: { id: projectId }, select: { goLiveAt: true } });
  const setGoLive = (phase === "GOLIVE" || phase === "MA") && !cur?.goLiveAt;
  const clearGoLive = phase === "DEV" && !!cur?.goLiveAt;
  const proj = await prisma.project.update({
    where: { id: projectId },
    data: { phase, ...(setGoLive ? { goLiveAt: new Date() } : clearGoLive ? { goLiveAt: null } : {}) },
    select: { slug: true },
  });
  revalidatePath(`/projects/${proj.slug}`);
}

export async function updateProjectDoc(projectId: string, field: "notes" | "feedback" | "golive" | "deploys" | "reviewers" | "feedbackLog", value: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!(await canEditProject(projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  if (!["notes", "feedback", "golive", "deploys", "reviewers", "feedbackLog"].includes(field)) throw new Error("Invalid field");

  // For checklist docs, notify people who were newly added as reviewers.
  let added: string[] = [];
  let proj: { name: string; slug: string } | null = null;
  if (field === "golive" || field === "deploys") {
    const before = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, slug: true, golive: true, deploys: true } });
    proj = before ? { name: before.name, slug: before.slug } : null;
    const oldVal = field === "golive" ? before?.golive : before?.deploys;
    const oldPairs = reviewerPairsOf(field, oldVal ?? null);
    const newPairs = reviewerPairsOf(field, value);
    // A reviewer is "newly assigned" if they appear on an item they weren't on before.
    const addedIds = new Set<string>();
    for (const p of newPairs) {
      if (oldPairs.has(p)) continue;
      const rid = p.split("::")[1];
      if (rid && rid !== session.user.id) addedIds.add(rid);
    }
    added = [...addedIds];
  }

  await prisma.project.update({ where: { id: projectId }, data: { [field]: value.slice(0, 200000) } });

  if (added.length > 0 && proj) {
    const label = field === "golive" ? "Go-live" : "Deploy";
    try {
      await prisma.notification.createMany({
        data: added.map((userId) => ({
          userId,
          channel: "IN_APP" as const,
          status: "PENDING" as const,
          subject: `ถูกมอบหมายให้ตรวจ ${label}`,
          body: `${session.user.name ?? "บางคน"} เพิ่มคุณเป็นผู้ตรวจเช็คลิสต์ ${label} ของโปรเจกต์ ${proj.name}`,
          payload: { projectSlug: proj.slug, tab: field === "golive" ? "golive" : "deploy" },
        })),
      });
    } catch {}
  }

  revalidatePath("/projects");
  return { ok: true };
}

const MEETING_STATUSES = ["proposed", "scheduled", "done", "cancelled"] as const;
const meetingSchema = z.object({
  projectId: z.string().min(1),
  kind: z.enum(["meeting", "training"]).optional(),
  status: z.enum(MEETING_STATUSES).optional(),
  title: z.string().trim().min(1).max(200),
  startAt: z.string().min(1),
  endAt: z.string().optional().nullable(),
  link: z.string().trim().max(2000).optional().nullable(),
  note: z.string().trim().max(2000).optional().nullable(),
  details: z.string().trim().max(10000).optional().nullable(),
  attendeeIds: z.array(z.string()).optional(),
});

// Bell notification for people added to a meeting/training (ผู้เกี่ยวข้อง). Excludes
// the actor; no-op on empty. Routes the bell to the meeting/training board tab.
async function notifyMeetingInvite(opts: { userIds: string[]; actorId: string; actorName: string; title: string; kind: string; slug: string | null }) {
  const ids = [...new Set(opts.userIds)].filter((id) => id && id !== opts.actorId);
  if (ids.length === 0 || !opts.slug) return;
  const label = opts.kind === "training" ? "เทรนนิง" : "ประชุม";
  const tab = opts.kind === "training" ? "training" : "meeting";
  try {
    await prisma.notification.createMany({
      data: ids.map((userId) => ({
        userId,
        channel: "IN_APP" as const,
        status: "PENDING" as const,
        subject: `คุณถูกเพิ่มเข้า${label}`,
        body: `${opts.actorName} เพิ่มคุณเข้า${label}: ${opts.title}`,
        payload: { projectSlug: opts.slug, tab },
      })),
    });
  } catch {}
}

export async function createProjectMeeting(input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = meetingSchema.parse(input);
  if (!(await canEditProject(data.projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  await prisma.projectMeeting.create({
    data: {
      projectId: data.projectId,
      kind: data.kind ?? "meeting",
      status: data.status ?? "scheduled",
      title: data.title,
      startAt: new Date(data.startAt),
      endAt: data.endAt ? new Date(data.endAt) : null,
      link: data.link || null,
      note: data.note || null,
      details: data.details || null,
      proposedById: session.user.id,
      ...(data.attendeeIds?.length ? { attendees: { connect: data.attendeeIds.map((id) => ({ id })) } } : {}),
    },
  });
  const proj = await prisma.project.findUnique({ where: { id: data.projectId }, select: { slug: true } });
  await notifyMeetingInvite({ userIds: data.attendeeIds ?? [], actorId: session.user.id, actorName: session.user.name ?? "บางคน", title: data.title, kind: data.kind ?? "meeting", slug: proj?.slug ?? null });
  revalidatePath("/projects");
  return { ok: true };
}

// Move a meeting through its lifecycle (proposed → scheduled → done / cancelled).
export async function updateMeetingStatus(meetingId: string, status: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const st = z.enum(MEETING_STATUSES).parse(status);
  const m = await prisma.projectMeeting.findUnique({ where: { id: meetingId }, select: { projectId: true } });
  if (!m) throw new Error("Not found");
  if (!(await canEditProject(m.projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  await prisma.projectMeeting.update({ where: { id: meetingId }, data: { status: st } });
  revalidatePath("/projects");
  return { ok: true };
}

// Save the post-meeting summary / minutes (Tiptap HTML).
export async function updateMeetingSummary(meetingId: string, summary: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const m = await prisma.projectMeeting.findUnique({ where: { id: meetingId }, select: { projectId: true } });
  if (!m) throw new Error("Not found");
  if (!(await canEditProject(m.projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  await prisma.projectMeeting.update({ where: { id: meetingId }, data: { summary: summary.trim() || null } });
  revalidatePath("/projects");
  return { ok: true };
}

// Spin an action item off a meeting into a real task in the same project.
export async function createMeetingTask(meetingId: string, title: string, assigneeId?: string | null) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const t = z.string().trim().min(1).max(200).parse(title);
  const m = await prisma.projectMeeting.findUnique({ where: { id: meetingId }, select: { projectId: true } });
  if (!m) throw new Error("Not found");
  if (!(await canEditProject(m.projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  let owner = session.user.id;
  if (assigneeId) {
    const u = await prisma.user.findFirst({ where: { id: assigneeId, active: true, status: "APPROVED" }, select: { id: true } });
    if (u) owner = u.id;
  }
  const proj = await prisma.project.findUnique({ where: { id: m.projectId }, select: { slug: true } });
  const agg = await prisma.task.aggregate({ where: { projectId: m.projectId }, _max: { projectSeq: true } });
  const projectSeq = (agg._max.projectSeq ?? 0) + 1;
  const code = proj ? `${proj.slug.toUpperCase()}-${projectSeq}` : null;
  const task = await prisma.task.create({
    data: {
      title: t,
      assigneeId: owner,
      creatorId: session.user.id,
      projectId: m.projectId,
      meetingId,
      projectSeq,
      code,
      assignees: { connect: { id: owner } },
    },
    select: { id: true, code: true, number: true, title: true, assignee: { select: { id: true, name: true, image: true } } },
  });
  // มอบหมายให้คนอื่น → เด้งกระดิ่งคนนั้น (ไปหน้างานโดยตรง)
  if (owner !== session.user.id) {
    try {
      await prisma.notification.create({
        data: { userId: owner, channel: "IN_APP", status: "PENDING", subject: "คุณถูกมอบหมายงาน", body: task.title, payload: { type: "task_assigned", taskId: task.id } },
      });
    } catch {}
  }
  revalidatePath("/projects");
  return task;
}

// Replace the full set of attendees (ผู้เกี่ยวข้อง) on a meeting / training.
export async function setMeetingAttendees(meetingId: string, attendeeIds: string[]) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const m = await prisma.projectMeeting.findUnique({
    where: { id: meetingId },
    select: { projectId: true, title: true, kind: true, attendees: { select: { id: true } }, project: { select: { slug: true } } },
  });
  if (!m) throw new Error("Not found");
  if (!(await canEditProject(m.projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  await prisma.projectMeeting.update({
    where: { id: meetingId },
    data: { attendees: { set: attendeeIds.map((id) => ({ id })) } },
  });
  const before = new Set(m.attendees.map((a) => a.id));
  await notifyMeetingInvite({ userIds: attendeeIds.filter((id) => !before.has(id)), actorId: session.user.id, actorName: session.user.name ?? "บางคน", title: m.title, kind: m.kind, slug: m.project?.slug ?? null });
  revalidatePath("/projects");
  return { ok: true };
}

export async function updateProjectMeeting(meetingId: string, input: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const data = meetingSchema.parse(input);
  const m = await prisma.projectMeeting.findUnique({
    where: { id: meetingId },
    select: { projectId: true, kind: true, attendees: { select: { id: true } }, project: { select: { slug: true } } },
  });
  if (!m) throw new Error("Not found");
  if (!(await canEditProject(m.projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  await prisma.projectMeeting.update({
    where: { id: meetingId },
    data: {
      title: data.title,
      startAt: new Date(data.startAt),
      endAt: data.endAt ? new Date(data.endAt) : null,
      link: data.link || null,
      note: data.note || null,
      details: data.details || null,
      attendees: { set: (data.attendeeIds ?? []).map((id) => ({ id })) },
    },
  });
  const before = new Set(m.attendees.map((a) => a.id));
  await notifyMeetingInvite({ userIds: (data.attendeeIds ?? []).filter((id) => !before.has(id)), actorId: session.user.id, actorName: session.user.name ?? "บางคน", title: data.title, kind: m.kind, slug: m.project?.slug ?? null });
  revalidatePath("/projects");
  return { ok: true };
}

export async function deleteProjectMeeting(meetingId: string) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  const m = await prisma.projectMeeting.findUnique({ where: { id: meetingId }, select: { projectId: true } });
  if (!m) throw new Error("Not found");
  if (!(await canEditProject(m.projectId, session.user.id, session.user.role))) throw new Error("Forbidden");
  await prisma.projectMeeting.delete({ where: { id: meetingId } });
  revalidatePath("/projects");
  return { ok: true };
}

const columnSchema = z.array(
  z.object({
    id: z.string().min(1).max(60),
    label: z.string().trim().min(1).max(60),
    color: z.string().min(1).max(20),
    type: z.enum(["todo", "active", "done", "cancel"]),
    links: z.array(z.object({ board: z.string().min(1).max(60), colId: z.string().min(1).max(60) })).optional(),
  }),
).min(1).max(30);

// Save custom board columns for a project (board managers: admin/owner/assigned).
export async function updateBoardColumns(projectId: string, board: string, columns: unknown) {
  const session = await actionSession();
  if (!session?.user) throw new Error("Unauthorized");
  if (!(await canManageBoards(projectId, session.user.id, session.user.role)))
    throw new Error("คุณไม่มีสิทธิ์แก้โครงสร้างบอร์ดของโปรเจกต์นี้");
  // board must be an existing ProjectBoard key for this project.
  const exists = await prisma.projectBoard.findUnique({ where: { projectId_key: { projectId, key: board } }, select: { id: true } });
  if (!exists) throw new Error("บอร์ดไม่ถูกต้อง");
  const cols = columnSchema.parse(columns);
  // Column ids must be unique within the board.
  if (new Set(cols.map((c) => c.id)).size !== cols.length) throw new Error("คอลัมน์ซ้ำกัน");
  const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { boardConfig: true } });
  if (!proj) throw new Error("Not found");
  let cfg: Record<string, unknown> = {};
  try { cfg = proj.boardConfig ? JSON.parse(proj.boardConfig) : {}; } catch {}
  cfg[board] = cols;
  await prisma.project.update({ where: { id: projectId }, data: { boardConfig: JSON.stringify(cfg) } });
  revalidatePath("/projects");
  return { ok: true };
}

// Per-tab visibility: { tabKey: allowedUserId[] }. Empty/absent = all members. Admin/owner/member.manage.
export async function updateTabVisibility(projectId: string, map: unknown) {
  await assertCanManageAccess(projectId);
  const parsed = z.record(z.string(), z.array(z.string())).parse(map);
  // Drop empty arrays to keep it tidy (empty = everyone).
  const clean: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(parsed)) if (v.length) clean[k] = v;
  await prisma.project.update({ where: { id: projectId }, data: { tabVisibility: JSON.stringify(clean) } });
  revalidatePath("/projects");
  return { ok: true };
}

// ตั้งสิทธิ์รายคน (capability toggles). caps = [] หมายถึง view อย่างเดียว. Admin/owner/member.manage เท่านั้น.
export async function setMemberPermissions(projectId: string, userId: string, caps: unknown) {
  const actor = await assertCanManageAccess(projectId);
  const list = z.array(z.string()).parse(caps).filter((c): c is ProjectCap => (ALL_CAPS as string[]).includes(c));
  const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, slug: true, memberPerms: true, ownerId: true, members: { select: { id: true } } } });
  if (!proj) throw new Error("ไม่พบโปรเจกต์");
  if (proj.ownerId === userId) throw new Error("เจ้าของโปรเจกต์มีสิทธิ์เต็มเสมอ");
  if (!proj.members.some((m) => m.id === userId)) throw new Error("ผู้ใช้นี้ไม่ได้เป็นสมาชิกโปรเจกต์");
  let map: Record<string, string[]> = {};
  try { map = proj.memberPerms ? JSON.parse(proj.memberPerms) : {}; } catch {}
  // เก็บ explicit ทุกครั้ง (รวม [] = view-only) เพื่อให้ "ปิดทุกสิทธิ์" ต่างจาก "ยังไม่ตั้งค่า (default)"
  const sorted = ALL_CAPS.filter((c) => list.includes(c));
  const sameAsDefault = sorted.length === DEFAULT_MEMBER_CAPS.length && DEFAULT_MEMBER_CAPS.every((c) => sorted.includes(c));
  if (sameAsDefault) delete map[userId]; else map[userId] = sorted;
  await prisma.project.update({ where: { id: projectId }, data: { memberPerms: JSON.stringify(map) } });
  await notifyProjectSelection({ userIds: [userId], actorId: actor.id, actorName: actor.name ?? "บางคน", projectName: proj.name, slug: proj.slug, subject: "สิทธิ์ของคุณในโปรเจกต์ถูกปรับ", verb: "ปรับสิทธิ์ของคุณในโปรเจกต์" });
  revalidatePath("/projects");
  return { ok: true };
}

// ตั้งหัวหน้าโปรเจค + ตำแหน่ง/บทบาทรายคนในโปรเจค (Team tab). Admin/owner/member.manage.
const teamMetaSchema = z.object({
  lead: z.string().nullable().optional(),
  roles: z.record(z.string(), z.object({ title: z.string().trim().max(80), order: z.coerce.number().int().min(0).max(9999) })).default({}),
});
export async function updateProjectTeam(projectId: string, input: unknown) {
  const actor = await assertCanManageAccess(projectId);
  const d = teamMetaSchema.parse(input);
  const proj = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, slug: true, ownerId: true, teamMeta: true, members: { select: { id: true } } } });
  if (!proj) throw new Error("ไม่พบโปรเจกต์");
  const allowed = new Set<string>([...proj.members.map((m) => m.id), ...(proj.ownerId ? [proj.ownerId] : [])]);
  // เก็บเฉพาะ role ของคนที่อยู่ในโปรเจค + ตัด title ว่าง
  const roles: Record<string, { title: string; order: number }> = {};
  for (const [uid, r] of Object.entries(d.roles)) {
    if (!allowed.has(uid)) continue;
    if (!r.title.trim() && r.order === 0) continue;
    roles[uid] = { title: r.title.trim(), order: r.order };
  }
  const lead = d.lead && allowed.has(d.lead) ? d.lead : null;
  await prisma.project.update({ where: { id: projectId }, data: { teamMeta: JSON.stringify({ lead, roles }) } });
  // แจ้งหัวหน้าคนใหม่ (ถ้าเพิ่งถูกตั้งและไม่ใช่ตัวเอง)
  const prevLead = (() => { try { return JSON.parse(proj.teamMeta ?? "{}")?.lead ?? null; } catch { return null; } })();
  if (lead && lead !== prevLead) {
    await notifyProjectSelection({ userIds: [lead], actorId: actor.id, actorName: actor.name ?? "บางคน", projectName: proj.name, slug: proj.slug, subject: "คุณถูกตั้งเป็นหัวหน้าโปรเจกต์", verb: "ตั้งคุณเป็นหัวหน้าโปรเจกต์" });
  }
  revalidatePath(`/projects/${proj.slug}`);
  revalidatePath("/projects");
  return { ok: true };
}

// Replace the full set of members on a project ("ผู้เกี่ยวข้อง"). Admin/owner/member.manage.
export async function setProjectMembers(projectId: string, memberIds: string[]) {
  const admin = await assertCanManageAccess(projectId);
  const before = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, slug: true, members: { select: { id: true } } } });
  await prisma.project.update({
    where: { id: projectId },
    data: { members: { set: memberIds.map((id) => ({ id })) } },
  });
  if (before) {
    const had = new Set(before.members.map((m) => m.id));
    await notifyProjectSelection({ userIds: memberIds.filter((id) => !had.has(id)), actorId: admin.id, actorName: admin.name ?? "บางคน", projectName: before.name, slug: before.slug, subject: "คุณถูกเพิ่มเข้าโปรเจกต์", verb: "เพิ่มคุณเข้าโปรเจกต์" });
  }
  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: "admin.project.members_set",
      entity: "project",
      entityId: projectId,
      metadata: { count: memberIds.length },
    },
  });
  revalidatePath("/admin/projects");
  revalidatePath("/projects");
}

export async function updateProjectStatus(projectId: string, status: ProjectStatus) {
  const admin = await requireAdmin();
  await prisma.project.update({ where: { id: projectId }, data: { status } });
  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.project.status_change", entity: "project", entityId: projectId, metadata: { status } },
  });
  revalidatePath("/admin/projects");
  revalidatePath("/ceo");
}

export async function deleteProject(projectId: string) {
  const admin = await requireAdmin();
  await prisma.task.updateMany({ where: { projectId }, data: { projectId: null } });
  await prisma.project.delete({ where: { id: projectId } });
  await prisma.auditLog.create({
    data: { userId: admin.id, action: "admin.project.delete", entity: "project", entityId: projectId },
  });
  revalidatePath("/admin/projects");
  revalidatePath("/ceo");
}
