// DEMO data for a Morning demo instance — every name, email, company and number here is made up.
// Run:  DEMO_MODE=1 node prisma/demo-seed.mjs   (refuses unless DEMO_MODE=1 and the DB name contains "demo")
import { PrismaClient } from "@prisma/client";

if (process.env.DEMO_MODE !== "1") throw new Error("demo-seed: DEMO_MODE=1 only");
// Safety net: the database name must contain "demo" so this can never wipe a real database.
if (!/\/[^/?]*demo[^/?]*(\?|$)/i.test(process.env.DATABASE_URL ?? "")) throw new Error("demo-seed: database name must contain \"demo\"");

const prisma = new PrismaClient();
const DAY = 86400000;
const now = new Date();
const bkk = (d, h = 9, m = 0) => {
  const x = new Date(d);
  x.setUTCHours(h - 7, m, 0, 0);
  return x;
};
const addDays = (d, n) => new Date(d.getTime() + n * DAY);
const dateOnly = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const workdaysBack = (n) => {
  const out = [];
  for (let d = new Date(now); out.length < n; d = addDays(d, -1)) if (![0, 6].includes(new Date(d.getTime() + 7 * 3600000).getUTCDay())) out.push(new Date(d));
  return out;
};
const pick = (arr, i) => arr[i % arr.length];

async function main() {
  const viewers = (process.env.DEMO_ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

  // ── org ──
  const depts = ["ผู้บริหาร", "พัฒนาระบบ", "ออกแบบ", "การตลาด", "ขายและลูกค้าสัมพันธ์"];
  for (const [i, name] of depts.entries()) await prisma.department.upsert({ where: { name }, update: {}, create: { name, order: i } });
  const positions = ["CEO", "Project Manager", "Senior Developer", "Developer", "UX/UI Designer", "QA Tester", "Marketing", "Account Executive"];
  for (const [i, name] of positions.entries()) await prisma.position.upsert({ where: { name }, update: {}, create: { name, order: i } });

  const teams = {};
  for (const [slug, name, description] of [
    ["product", "ทีมพัฒนาผลิตภัณฑ์", "พัฒนาเว็บและแอปให้ลูกค้า"],
    ["design", "ทีมออกแบบ", "UX/UI และแบรนด์"],
    ["growth", "ทีมการตลาดและขาย", "คอนเทนต์ โฆษณา และดูแลลูกค้า"],
  ]) teams[slug] = await prisma.team.upsert({ where: { slug }, update: {}, create: { slug, name, description } });

  // ── people (fictional) ──
  const approved = { status: "APPROVED", active: true, approvedAt: addDays(now, -120), rulesAcceptedAt: addDays(now, -120), hasSeenTour: true, guideBannerDismissed: true, themePreference: "light" };
  const people = [
    ["somchai@demo.example.com", "สมชาย ใจดี", "MANAGER", "Project Manager", "พัฒนาระบบ", "product"],
    ["nida@demo.example.com", "นิดา รักงาน", "EMPLOYEE", "Senior Developer", "พัฒนาระบบ", "product"],
    ["krit@demo.example.com", "กฤต วงศ์สวัสดิ์", "EMPLOYEE", "Developer", "พัฒนาระบบ", "product"],
    ["ploy@demo.example.com", "พลอย แสงทอง", "EMPLOYEE", "QA Tester", "พัฒนาระบบ", "product"],
    ["mint@demo.example.com", "มิ้นท์ ศรีสุข", "MANAGER", "UX/UI Designer", "ออกแบบ", "design"],
    ["ton@demo.example.com", "ต้น เพชรดี", "EMPLOYEE", "UX/UI Designer", "ออกแบบ", "design"],
    ["fah@demo.example.com", "ฟ้า บุญมา", "MANAGER", "Marketing", "การตลาด", "growth"],
    ["bank@demo.example.com", "แบงค์ ทองคำ", "EMPLOYEE", "Account Executive", "ขายและลูกค้าสัมพันธ์", "growth"],
    ["june@demo.example.com", "จูน มีสุข", "EMPLOYEE", "Marketing", "การตลาด", "growth"],
  ];
  const U = {};
  for (const [i, [email, name, role, position, department, team]] of people.entries()) {
    U[email.split("@")[0]] = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, name, role, position, department, teamId: teams[team].id, employeeId: `EMP-${String(101 + i)}`, startDate: addDays(now, -400 + i * 30), phone: `08${i}-000-00${i}0`, ...approved },
    });
  }
  // the people allowed to look at the demo: CEO so every page is visible
  for (const [i, email] of viewers.entries()) {
    U[`viewer${i}`] = await prisma.user.upsert({
      where: { email },
      update: { role: "CEO", ...approved },
      create: { email, name: "ผู้เยี่ยมชม (เดโม)", role: "CEO", position: "CEO", department: "ผู้บริหาร", employeeId: `DEMO-${i + 1}`, ...approved },
    });
  }
  const ceo = U.viewer0 ?? U.somchai;
  await prisma.team.update({ where: { id: teams.product.id }, data: { managerId: U.somchai.id } });
  await prisma.team.update({ where: { id: teams.design.id }, data: { managerId: U.mint.id } });
  await prisma.team.update({ where: { id: teams.growth.id }, data: { managerId: U.fah.id } });

  if ((await prisma.task.count()) > 0) {
    console.log("demo-seed: data already there, people refreshed only");
    return;
  }

  // ── projects + tasks ──
  const BOARDS = [["BA", "BA", "sky"], ["UX_UI", "UX/UI", "violet"], ["DEV", "Dev", "blue"], ["OPS", "Ops", "amber"], ["TESTER", "Tester", "emerald"]];
  const projects = [
    ["shop-baansuan", "เว็บร้านค้า บ้านสวนออร์แกนิก", "#16a34a", "ACTIVE", "DEV", U.somchai, -60, 30],
    ["app-fitlife", "แอปสมาชิก FitLife Gym", "#2563eb", "ACTIVE", "GOLIVE", U.somchai, -90, 7],
    ["rebrand-chaba", "รีแบรนด์ คาเฟ่ชบา", "#db2777", "ACTIVE", "DEV", U.mint, -20, 25],
    ["crm-internal", "ระบบหลังบ้านภายใน", "#7c3aed", "PLANNING", "DEV", U.nida, 5, 90],
  ];
  const P = {};
  for (const [slug, name, color, status, phase, owner, start, end] of projects) {
    P[slug] = await prisma.project.create({
      data: { slug, name, color, status, phase, ownerId: owner.id, teamId: owner.teamId, startDate: addDays(now, start), endDate: addDays(now, end), description: `${name} (โปรเจกต์ตัวอย่าง)` },
    });
    await prisma.projectBoard.createMany({ data: BOARDS.map(([key, label, c], order) => ({ projectId: P[slug].id, key, label, color: c, order })) });
    await prisma.project.update({ where: { id: P[slug].id }, data: { members: { connect: [U.somchai, U.nida, U.krit, U.ploy, U.mint, U.ton].map((u) => ({ id: u.id })) } } });
  }

  const tasks = [
    ["shop-baansuan", "DEV", "ทำหน้าตะกร้าสินค้าและชำระเงิน", "IN_PROGRESS", "HIGH", U.nida, 3],
    ["shop-baansuan", "DEV", "เชื่อม QR PromptPay", "TODO", "HIGH", U.krit, 6],
    ["shop-baansuan", "UX_UI", "ออกแบบหน้ารายละเอียดสินค้า (มือถือ)", "DONE", "MEDIUM", U.ton, -4],
    ["shop-baansuan", "TESTER", "ทดสอบสั่งซื้อครบขั้นตอน", "TODO", "MEDIUM", U.ploy, 9],
    ["shop-baansuan", "BA", "สรุปขั้นตอนจัดส่งกับลูกค้า", "DONE", "LOW", U.somchai, -8],
    ["app-fitlife", "DEV", "ระบบจองคลาสออนไลน์", "DONE", "URGENT", U.nida, -2],
    ["app-fitlife", "DEV", "แจ้งเตือนก่อนคลาสเริ่ม 1 ชั่วโมง", "IN_PROGRESS", "HIGH", U.krit, 1],
    ["app-fitlife", "TESTER", "UAT รอบสุดท้ายกับลูกค้า", "IN_PROGRESS", "URGENT", U.ploy, 2],
    ["app-fitlife", "OPS", "เตรียมขึ้น App Store / Play Store", "BLOCKED", "HIGH", U.somchai, 4],
    ["app-fitlife", "UX_UI", "ปรับหน้าโปรไฟล์สมาชิก", "DONE", "MEDIUM", U.ton, -6],
    ["rebrand-chaba", "UX_UI", "ทำโลโก้ 3 แบบให้ลูกค้าเลือก", "DONE", "HIGH", U.mint, -3],
    ["rebrand-chaba", "UX_UI", "ออกแบบเมนูและป้ายหน้าร้าน", "IN_PROGRESS", "MEDIUM", U.ton, 5],
    ["rebrand-chaba", "BA", "สัมภาษณ์ลูกค้าประจำ 10 คน", "DONE", "MEDIUM", U.mint, -10],
    ["crm-internal", "BA", "เก็บความต้องการทีมขาย", "TODO", "MEDIUM", U.bank, 12],
    ["crm-internal", "DEV", "ร่างโครงฐานข้อมูลลูกค้า", "TODO", "LOW", U.nida, 20],
  ];
  const stageOf = (s) => (s === "DONE" ? "DONE" : s === "IN_PROGRESS" ? "IN_PROGRESS" : "TODO");
  let seq = {};
  for (const [proj, board, title, status, priority, who, due] of tasks) {
    seq[proj] = (seq[proj] ?? 0) + 1;
    await prisma.task.create({
      data: {
        title, status, priority, board, stage: stageOf(status), projectId: P[proj].id, projectSeq: seq[proj], assigneeId: who.id, creatorId: U.somchai.id, teamId: who.teamId,
        dueDate: bkk(addDays(now, due), 18), startedAt: status !== "TODO" ? addDays(now, due - 5) : null, completedAt: status === "DONE" ? addDays(now, due) : null,
        description: "<p>งานตัวอย่างสำหรับเดโม</p>", estimatedMinutes: 240,
      },
    });
  }
  // personal / growth tasks without a project
  for (const [title, status, who, due] of [
    ["วางแผนคอนเทนต์เดือนหน้า 12 โพสต์", "IN_PROGRESS", U.fah, 4],
    ["ยิงแอดโปรโมชันปลายปี", "TODO", U.june, 7],
    ["ติดตามใบเสนอราคา 3 ลูกค้า", "IN_PROGRESS", U.bank, 2],
    ["สรุปยอดขายเดือนนี้", "TODO", U.bank, 9],
  ]) await prisma.task.create({ data: { title, status, priority: "MEDIUM", assigneeId: who.id, creatorId: who.id, teamId: who.teamId, dueDate: bkk(addDays(now, due), 18) } });

  // ── check-ins: last 10 working days ──
  const plans = ["ทำต่อจากเมื่อวาน + ประชุมทีม 10 โมง", "แก้บั๊กที่ลูกค้าแจ้ง", "ออกแบบหน้าใหม่ให้เสร็จ", "ทดสอบฟีเจอร์ก่อนส่งลูกค้า", "เตรียมเอกสารประชุมลูกค้า"];
  const sums = ["เสร็จตามแผน", "เสร็จ 80% เหลือเก็บรายละเอียด", "ส่งให้ลูกค้าดูแล้ว รอตอบกลับ", "ติดรอข้อมูลจากลูกค้า"];
  const staff = Object.values(U).filter((u) => !viewers.includes(u.email));
  const days = workdaysBack(10);
  const rows = [];
  days.forEach((d, di) => staff.forEach((u, ui) => {
    if ((di + ui) % 11 === 5) return; // someone off now and then
    const late = (di * 3 + ui) % 9 === 0;
    rows.push({ type: "MORNING", userId: u.id, workLocation: (di + ui) % 4 === 0 ? "WFH" : "ONSITE", mood: 3 + ((di + ui) % 3), plan: pick(plans, di + ui), createdAt: bkk(d, late ? 9 : 8, late ? 47 : 20 + ((ui * 7) % 35)) });
    if (di > 0 || new Date().getUTCHours() + 7 >= 18) rows.push({ type: "EVENING", userId: u.id, summary: pick(sums, di + ui), blockers: (di + ui) % 7 === 0 ? "รอไฟล์ภาพจากลูกค้า" : null, needsHelp: (di + ui) % 13 === 0, createdAt: bkk(d, 18, 5 + ui) });
  }));
  await prisma.checkIn.createMany({ data: rows });

  // ── leave, goals, people stuff ──
  await prisma.leaveRequest.createMany({ data: [
    { userId: U.krit.id, type: "VACATION", status: "APPROVED", startDate: dateOnly(addDays(now, 10)), endDate: dateOnly(addDays(now, 12)), reason: "เที่ยวกับครอบครัว", approvedBy: U.somchai.id, approvedAt: addDays(now, -2) },
    { userId: U.june.id, type: "SICK", status: "APPROVED", startDate: dateOnly(addDays(now, -3)), endDate: dateOnly(addDays(now, -3)), reason: "ไม่สบาย มีไข้", approvedBy: U.fah.id, approvedAt: addDays(now, -3) },
    { userId: U.ton.id, type: "PERSONAL", status: "PENDING", startDate: dateOnly(addDays(now, 4)), endDate: dateOnly(addDays(now, 4)), halfDay: true, reason: "ทำธุระที่ธนาคาร" },
  ] });
  const weekStart = addDays(now, -((new Date(now.getTime() + 7 * 3600000).getUTCDay() + 6) % 7));
  await prisma.goal.createMany({ data: [
    { userId: U.nida.id, title: "ปิดงานตะกร้าสินค้าให้ทันเดโมลูกค้า", progress: 70, periodStart: weekStart, periodEnd: addDays(weekStart, 6) },
    { userId: U.ploy.id, title: "UAT FitLife ผ่านไม่มีบั๊กใหญ่", progress: 50, periodStart: weekStart, periodEnd: addDays(weekStart, 6) },
    { userId: U.fah.id, title: "ยอดผู้ติดตามเพจ +1,000", scope: "MONTHLY", progress: 64, periodStart: addDays(now, -19), periodEnd: addDays(now, 10) },
    { userId: U.bank.id, title: "ปิดดีล 2 ลูกค้าใหม่", scope: "MONTHLY", progress: 50, periodStart: addDays(now, -19), periodEnd: addDays(now, 10) },
  ] });
  await prisma.kudos.createMany({ data: [
    { fromUserId: U.somchai.id, toUserId: U.ploy.id, message: "เจอบั๊กสำคัญก่อนลูกค้าเจอ ขอบคุณมาก", emoji: "🙌", createdAt: addDays(now, -1) },
    { fromUserId: U.mint.id, toUserId: U.ton.id, message: "งานเมนูคาเฟ่สวยมาก ลูกค้าชอบ", emoji: "🎨", createdAt: addDays(now, -2) },
    { fromUserId: U.fah.id, toUserId: U.june.id, message: "แอดเดือนนี้ได้ผลดีเกินเป้า", emoji: "🚀", createdAt: addDays(now, -4) },
  ] });
  await prisma.announcement.createMany({ data: [
    { authorId: ceo.id, title: "ยินดีต้อนรับสู่ Morning (เดโม)", body: "ระบบนี้เป็นเดโม ข้อมูลทั้งหมดเป็นข้อมูลสมมติ ลองกดดูได้ทุกหน้า", pinned: true },
    { authorId: U.somchai.id, title: "ประชุมรวมทุกวันจันทร์ 10:00", body: "สรุปงานสัปดาห์ก่อนและวางแผนสัปดาห์นี้ ห้องประชุมใหญ่หรือ Google Meet" },
  ] });
  const year = new Date(now.getTime() + 7 * 3600000).getUTCFullYear();
  await prisma.companyHoliday.createMany({ data: [
    { name: "วันพ่อแห่งชาติ", date: new Date(Date.UTC(year, 11, 5)), emoji: "💛" },
    { name: "วันรัฐธรรมนูญ", date: new Date(Date.UTC(year, 11, 10)) },
    { name: "วันสิ้นปี", date: new Date(Date.UTC(year, 11, 31)), emoji: "🎉" },
  ] });

  // ── CRM (CEO-only) ──
  const stages = [["LEAD", "ลูกค้าใหม่", "zinc", 10], ["QUALIFIED", "คุยรายละเอียด", "sky", 30], ["PROPOSAL", "ส่งใบเสนอราคา", "violet", 60], ["NEGOTIATION", "ต่อรอง", "amber", 80]];
  const S = {};
  for (const [i, [key, label, color, probability]] of stages.entries()) S[key] = await prisma.pipelineStage.upsert({ where: { key }, update: {}, create: { key, label, color, probability, order: i } });
  for (const [name, title, stage, amount] of [
    ["บ้านสวนออร์แกนิก", "เว็บร้านค้าออนไลน์", "NEGOTIATION", 180000],
    ["FitLife Gym", "แอปสมาชิก เฟส 2", "PROPOSAL", 320000],
    ["คาเฟ่ชบา", "ดูแลโซเชียลรายเดือน", "QUALIFIED", 25000],
    ["โรงเรียนกวดวิชาดาวเด่น", "ระบบลงทะเบียนเรียน", "LEAD", 150000],
  ]) {
    const c = await prisma.customer.create({ data: { name, legalName: `บริษัท ${name} จำกัด (สมมติ)`, source: "REFERRAL", ownerId: U.bank.id, createdById: U.bank.id } });
    await prisma.deal.create({ data: { title, customerId: c.id, stageId: S[stage].id, amount, probability: S[stage].probability, expectedClose: addDays(now, 20), source: "REFERRAL", ownerId: U.bank.id, createdById: U.bank.id } });
  }
  console.log("demo-seed: done", { users: await prisma.user.count(), tasks: await prisma.task.count(), checkIns: await prisma.checkIn.count() });
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
