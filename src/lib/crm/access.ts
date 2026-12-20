import type { Role } from "@prisma/client";

// ใครเห็น/ใช้ CRM ได้: CEO ทุกคน + อีเมลใน env CRM_ALLOWED_EMAILS (คั่นด้วย comma)
// ใช้ร่วมทั้ง layout / page / action / sidebar / mobile-nav
import { CRM_EMAILS } from "@/lib/site-config";
export { CRM_EMAILS };

export function canAccessCrm(user: { role: Role; email?: string | null } | null | undefined): boolean {
  if (!user) return false;
  if (user.role === "CEO") return true;
  return !!user.email && CRM_EMAILS.has(user.email.toLowerCase());
}
