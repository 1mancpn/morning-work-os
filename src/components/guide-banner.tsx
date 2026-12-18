import { prisma } from "@/lib/prisma";
import { GuideBannerClient } from "./guide-banner-client";

export async function GuideBanner({ userId }: { userId: string }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { hasSeenTour: true, guideBannerDismissed: true },
  });
  if (!user) return null;
  if (!user.hasSeenTour) return null; // Modal shows instead
  if (user.guideBannerDismissed) return null;

  return <GuideBannerClient />;
}
