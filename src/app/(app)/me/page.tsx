import { auth } from "@/lib/auth";
import { PersonDetailView } from "@/components/people/person-detail-view";
import type { KpiWindow } from "@/lib/kpi";

export default async function MePage({ searchParams }: { searchParams: Promise<{ window?: string }> }) {
  const session = await auth();
  const sp = await searchParams;
  const window: KpiWindow = sp.window === "week" || sp.window === "90d" ? sp.window : "month";
  return <PersonDetailView userId={session!.user.id} selfView window={window} basePath="/me" />;
}
