import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PersonDetailView } from "@/components/people/person-detail-view";
import type { KpiWindow } from "@/lib/kpi";

export default async function PersonDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ window?: string }>;
}) {
  const session = await auth();
  if (!["CEO", "ADMIN"].includes(session!.user.role)) redirect("/dashboard");

  const { id } = await params;
  const sp = await searchParams;
  const window: KpiWindow = sp.window === "week" || sp.window === "90d" ? sp.window : "month";

  return (
    <div className="space-y-6">
      <Link href="/ceo/teams" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> กลับไปพนักงาน
      </Link>
      <PersonDetailView userId={id} window={window} basePath={`/ceo/people/${id}`} />
    </div>
  );
}
