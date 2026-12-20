import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isLineLinkCodeFresh, issueLineLinkCode } from "@/lib/integrations/line-link";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LineStatusCard } from "@/components/settings/line-status-card";
import { ProfileForm } from "@/components/settings/profile-form";
import { ThemeSettingCard } from "@/components/settings/theme-setting-card";

export default async function SettingsPage() {
  const session = await auth();
  const [me, positions, departments] = await Promise.all([
    prisma.user.findUnique({ where: { id: session!.user.id } }),
    prisma.position.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { name: "asc" }] }),
    prisma.department.findMany({ where: { active: true }, orderBy: [{ order: "asc" }, { name: "asc" }] }),
  ]);
  if (!me) return null;
  // Expired codes are not accepted by the LINE webhook, so show a fresh one.
  let linkCode = me.lineLinkCode;
  if (!me.lineUserId && (!linkCode || !(await isLineLinkCodeFresh(me.id)))) {
    linkCode = await issueLineLinkCode(me.id);
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader emoji="gear" title="ตั้งค่า" description="โปรไฟล์และการเชื่อมต่อส่วนตัว" />

      <ThemeSettingCard />

      <Card className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
        <CardHeader>
          <CardTitle className="text-base">โปรไฟล์</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar className="size-14">
              {me.image && <AvatarImage src={me.image} />}
              <AvatarFallback className="bg-muted text-lg">{me.name?.[0] ?? "?"}</AvatarFallback>
            </Avatar>
            <div>
              <div className="text-sm text-muted-foreground">{me.email}</div>
              <div className="mt-1 flex gap-2">
                <Badge variant="outline" className="border-tint/10 bg-tint/5 text-xs">{me.role}</Badge>
                <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-600 dark:text-emerald-300">{me.status}</Badge>
                {me.employeeId && (
                  <Badge variant="outline" className="border-tint/10 bg-tint/5 text-xs">#{me.employeeId}</Badge>
                )}
              </div>
            </div>
          </div>

          <ProfileForm
            initial={{
              name: me.name,
              position: me.position,
              department: me.department,
              phone: me.phone,
              bio: me.bio,
              birthday: me.birthday,
            }}
            positions={positions.map((p) => ({ id: p.id, name: p.name }))}
            departments={departments.map((d) => ({ id: d.id, name: d.name }))}
          />

          {(me.employeeId || me.startDate) && (
            <div className="mt-4 rounded-md border border-tint/5 bg-tint/[0.02] p-3 text-xs text-muted-foreground">
              <div className="mb-1 font-semibold text-muted-foreground">ข้อมูลจาก HR (ติดต่อ admin เพื่อแก้ไข)</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {me.employeeId && <span>รหัส: {me.employeeId}</span>}
                {me.startDate && <span>เริ่มงาน: {me.startDate.toLocaleDateString("th-TH")}</span>}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <LineStatusCard linked={!!me.lineUserId} linkedAt={me.lineLinkedAt} linkCode={linkCode} />
    </div>
  );
}
