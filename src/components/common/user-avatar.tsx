import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type AvatarUser = { name: string | null; email: string; image: string | null };

// อวตารผู้ใช้ + ตัวอักษรย่อ fallback — รวม logic (name ?? email)[0] ที่พิมพ์ซ้ำ ~40 ที่
export function UserAvatar({ user, className, fallbackClassName }: { user: AvatarUser; className?: string; fallbackClassName?: string }) {
  return (
    <Avatar className={cn("size-4 shrink-0", className)} title={user.name ?? user.email}>
      {user.image && <AvatarImage src={user.image} />}
      <AvatarFallback className={cn("bg-muted text-[7px]", fallbackClassName)}>
        {(user.name ?? user.email)[0]?.toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}
