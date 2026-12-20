import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, Circle } from "lucide-react";
import { OnboardingProfileForm } from "@/components/onboarding/profile-form";
import { LineLinkCard } from "@/components/onboarding/line-link-card";
import { RequestApprovalButton } from "@/components/onboarding/request-approval-button";
import { ApprovalWaiting } from "@/components/onboarding/waiting-state";
import { isLineLinkCodeFresh, issueLineLinkCode } from "@/lib/integrations/line-link";
import { Emoji } from "@/components/common/emoji";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  let user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");

  if (user.status === "APPROVED") redirect("/dashboard");
  if (user.status === "REJECTED") {
    return (
      <div className="max-w-xl space-y-4">
        <Card className="border-red-500/30 bg-red-500/5">
          <CardContent className="p-6 text-center">
            <h2 className="text-lg font-semibold text-red-600 dark:text-red-300">คำขอไม่ผ่านการอนุมัติ</h2>
            {user.rejectedReason && <p className="mt-2 text-sm text-muted-foreground">เหตุผล: {user.rejectedReason}</p>}
            <p className="mt-4 text-sm text-muted-foreground">กรุณาติดต่อผู้ดูแลระบบ</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Re-issue when missing or expired, so the code on screen always works.
  if (!user.lineUserId && (!user.lineLinkCode || !(await isLineLinkCodeFresh(user.id)))) {
    await issueLineLinkCode(user.id);
    user = (await prisma.user.findUnique({ where: { id: user.id } }))!;
  }

  const [positions, departments] = await Promise.all([
    prisma.position.findMany({ where: { active: true }, orderBy: { order: "asc" } }),
    prisma.department.findMany({ where: { active: true }, orderBy: { order: "asc" } }),
  ]);

  const profileDone = !!user.position && !!user.department && !!user.phone && !!user.birthday;
  const lineDone = !!user.lineUserId;
  const submitted = !!user.approvalRequestedAt;

  // If user already submitted → show waiting state (full-screen)
  if (submitted) {
    return (
      <div className="max-w-2xl space-y-8">
        <div className="text-center">
          <Avatar className="mx-auto size-20">
            {user.image && <AvatarImage src={user.image} />}
            <AvatarFallback className="bg-muted text-2xl">{user.name?.[0] ?? "?"}</AvatarFallback>
          </Avatar>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            ขอบคุณ {user.name?.split(" ")[0] ?? ""} <Emoji name="wave" size={28} />
          </h1>
        </div>
        <ApprovalWaiting
          submittedAt={user.approvalRequestedAt!}
          lineLinked={lineDone}
          email={user.email}
        />
      </div>
    );
  }

  const step = !profileDone ? 1 : !lineDone ? 2 : 3;

  return (
    <div className="max-w-3xl space-y-8">
      <div className="text-center">
        <Avatar className="mx-auto size-20">
          {user.image && <AvatarImage src={user.image} />}
          <AvatarFallback className="bg-muted text-2xl">{user.name?.[0] ?? "?"}</AvatarFallback>
        </Avatar>
        <h1 className="mt-4 inline-flex items-center justify-center gap-3 text-3xl font-semibold tracking-tight">
          ยินดีต้อนรับ {user.name?.split(" ")[0] ?? ""}
          <Emoji name="wave" size={36} />
        </h1>
        <p className="mt-2 text-muted-foreground">ทำตาม 3 ขั้นตอนเพื่อเริ่มใช้งาน</p>
      </div>

      <Steps current={step} profileDone={profileDone} lineDone={lineDone} />

      <div className="space-y-6">
        <Section number={1} title="ข้อมูลพนักงาน" done={profileDone} active={step === 1}>
          <OnboardingProfileForm
            initial={{
              position: user.position ?? "",
              department: user.department ?? "",
              phone: user.phone ?? "",
              bio: user.bio ?? "",
              startDate: user.startDate ? user.startDate.toISOString().slice(0, 10) : "",
              birthday: user.birthday ? user.birthday.toISOString().slice(0, 10) : "",
            }}
            positions={positions.map((p) => ({ id: p.id, name: p.name }))}
            departments={departments.map((d) => ({ id: d.id, name: d.name }))}
          />
        </Section>

        <Section number={2} title="เชื่อม LINE" done={lineDone} active={step === 2} disabled={!profileDone}>
          <LineLinkCard code={user.lineLinkCode!} linked={lineDone} />
        </Section>

        <Section number={3} title="ส่งคำขออนุมัติ" done={false} active={step === 3} disabled={step < 3}>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              เมื่อ Admin กดอนุมัติแล้ว คุณจะได้รับแจ้งเตือนทาง LINE และอีเมล พร้อมเข้าใช้งานระบบได้เลย
            </p>
            <RequestApprovalButton disabled={step < 3} />
          </div>
        </Section>
      </div>
    </div>
  );
}

function Steps({ current, profileDone, lineDone }: { current: number; profileDone: boolean; lineDone: boolean }) {
  const items = [
    { n: 1, label: "ข้อมูล", done: profileDone },
    { n: 2, label: "LINE", done: lineDone },
    { n: 3, label: "อนุมัติ", done: false },
  ];
  return (
    <div className="flex items-center justify-center gap-2">
      {items.map((it, i) => {
        const active = current === it.n;
        return (
          <div key={it.n} className="flex items-center gap-2">
            <div className="flex items-center gap-2">
              <div
                className={`flex size-7 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                  it.done
                    ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"
                    : active
                      ? "border-tint/50 bg-tint/10 text-foreground"
                      : "border-tint/10 bg-tint/5 text-muted-foreground"
                }`}
              >
                {it.done ? <CheckCircle2 className="size-4" /> : it.n}
              </div>
              <span className={active ? "text-foreground" : "text-muted-foreground"}>{it.label}</span>
            </div>
            {i < items.length - 1 && <div className={`h-px w-8 ${it.done ? "bg-emerald-500/40" : "bg-tint/10"}`} />}
          </div>
        );
      })}
    </div>
  );
}

function Section({
  title,
  done,
  active,
  disabled,
  children,
}: {
  number: number;
  title: string;
  done: boolean;
  active: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className={`border-tint/10 transition-opacity ${disabled ? "opacity-40" : ""} ${active ? "bg-gradient-to-b from-tint/[0.05] to-transparent" : "bg-tint/[0.02]"}`}>
      <CardContent className="p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-full border border-tint/10 bg-tint/5 font-mono text-sm">
            {done ? <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" /> : active ? <Clock className="size-4 text-amber-600 dark:text-amber-300" /> : <Circle className="size-4 text-muted-foreground" />}
          </div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {done && <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-600 dark:text-emerald-300">เสร็จแล้ว</Badge>}
        </div>
        {children}
      </CardContent>
    </Card>
  );
}
