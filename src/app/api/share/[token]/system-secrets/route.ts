import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseSysInfo } from "@/lib/projects/share-system-info";
import { verifyPin, decryptSecret } from "@/lib/vault-crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

// POST { pin } for a project share token → verify PIN server-side and return the
// decrypted credentials. Passwords never leave the server unless the PIN matches.
// Brute-force guard: lock for 15 min after 5 wrong attempts (state kept in the blob).
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const body = (await req.json().catch(() => ({}))) as { pin?: unknown };
  const pin = String(body.pin ?? "").trim();
  if (!/^\d{4,8}$/.test(pin)) return NextResponse.json({ error: "PIN ไม่ถูกต้อง" }, { status: 400 });

  const share = await prisma.projectShare.findUnique({
    where: { token },
    select: { revokedAt: true, projectId: true },
  });
  if (!share || share.revokedAt || !share.projectId) return NextResponse.json({ error: "ลิงก์ใช้ไม่ได้" }, { status: 404 });

  const project = await prisma.project.findUnique({ where: { id: share.projectId }, select: { shareSystemInfo: true } });
  const info = parseSysInfo(project?.shareSystemInfo);
  if (!info?.pin || !info.kdfSalt) return NextResponse.json({ error: "ยังไม่ได้ตั้งรหัสสำหรับส่วนนี้" }, { status: 400 });

  const now = Date.now();
  const save = () => prisma.project.update({ where: { id: share.projectId! }, data: { shareSystemInfo: JSON.stringify(info) } });

  if (info.pin.lockedUntil && info.pin.lockedUntil > now) {
    const mins = Math.ceil((info.pin.lockedUntil - now) / 60000);
    return NextResponse.json({ error: `ใส่รหัสผิดหลายครั้ง ถูกล็อก ${mins} นาที` }, { status: 429 });
  }

  if (!verifyPin(pin, info.pin.salt, info.pin.hash)) {
    const fails = (info.pin.fails ?? 0) + 1;
    info.pin.fails = fails;
    let msg = `PIN ไม่ถูกต้อง (เหลืออีก ${MAX_FAILS - fails} ครั้ง)`;
    if (fails >= MAX_FAILS) {
      info.pin.lockedUntil = now + LOCK_MS;
      info.pin.fails = 0;
      msg = "ใส่รหัสผิดเกินกำหนด ถูกล็อก 15 นาที";
    }
    await save();
    return NextResponse.json({ error: msg }, { status: 403 });
  }

  // Correct PIN — clear any fail state, then decrypt.
  if (info.pin.fails || info.pin.lockedUntil) {
    info.pin.fails = 0;
    info.pin.lockedUntil = undefined;
    await save();
  }
  const creds = (info.creds ?? []).map((c) => ({
    id: c.id,
    label: c.label,
    username: c.username,
    password: decryptSecret(pin, info.kdfSalt!, c.secret) ?? "",
  }));
  return NextResponse.json({ creds });
}
