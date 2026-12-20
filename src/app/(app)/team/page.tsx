import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export default async function TeamPage() {
  const session = await auth();
  const role = session!.user.role;

  const users =
    role === "CEO" || role === "ADMIN"
      ? await prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" } })
      : await prisma.user.findMany({
          where: { teamId: session!.user.teamId, active: true },
          orderBy: { name: "asc" },
        });

  return (
    <div className="space-y-6">
      <PageHeader emoji="handshake" title="ทีม" description="สมาชิกในทีมของคุณ" />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {users.map((u) => (
          <Card key={u.id} className="border-tint/10 bg-gradient-to-b from-tint/[0.03] to-transparent">
            <CardContent className="flex items-center gap-3 p-4">
              <Avatar className="size-10">
                {u.image && <AvatarImage src={u.image} />}
                <AvatarFallback className="bg-muted">{u.name?.[0] ?? "?"}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{u.name ?? u.email}</div>
                <div className="truncate text-xs text-muted-foreground">{u.position ?? u.email}</div>
              </div>
              <Badge variant="outline" className="border-tint/10 bg-tint/5 text-xs">{u.role}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
