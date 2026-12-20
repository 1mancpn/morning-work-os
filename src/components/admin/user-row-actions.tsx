"use client";

import { useState, useTransition } from "react";
import { MoreHorizontal, UserCog, UserX, UserCheck, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { updateUserRole, toggleUserActive } from "@/lib/actions/admin";
import { OffboardDialog } from "@/components/admin/offboard-dialog";
import { toast } from "sonner";
import type { Role } from "@prisma/client";

const ROLES: Role[] = ["EMPLOYEE", "MANAGER", "CEO", "ADMIN"];

export function UserRowActions({
  userId,
  userName,
  currentRole,
  active,
  isSelf,
}: {
  userId: string;
  userName: string;
  currentRole: Role;
  active: boolean;
  isSelf: boolean;
}) {
  const [pending, start] = useTransition();
  const [offboardOpen, setOffboardOpen] = useState(false);

  const handleRole = (role: Role) => {
    start(async () => {
      try {
        await updateUserRole(userId, role);
        toast.success(`เปลี่ยน role เป็น ${role}`);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  const handleToggle = () => {
    start(async () => {
      try {
        await toggleUserActive(userId, !active);
        toast.success(active ? "ปิดบัญชีแล้ว" : "เปิดบัญชีแล้ว");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8 hover:bg-tint/5" disabled={pending}>
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuLabel>จัดการผู้ใช้</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={isSelf}>
              <UserCog className="mr-2 size-4" /> เปลี่ยน Role
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {ROLES.map((r) => (
                <DropdownMenuItem key={r} disabled={r === currentRole} onClick={() => handleRole(r)}>
                  {r} {r === currentRole && "✓"}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleToggle} disabled={isSelf} className={active ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}>
            {active ? (
              <>
                <UserX className="mr-2 size-4" /> ปิดบัญชี (ชั่วคราว)
              </>
            ) : (
              <>
                <UserCheck className="mr-2 size-4" /> เปิดบัญชี
              </>
            )}
          </DropdownMenuItem>
          {active && (
            <DropdownMenuItem
              onClick={() => setOffboardOpen(true)}
              disabled={isSelf}
              className="text-red-600 dark:text-red-400"
            >
              <UserMinus className="mr-2 size-4" /> Offboard (ลาออก)
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {active && !isSelf && (
        <OffboardDialog
          userId={userId}
          userName={userName}
          open={offboardOpen}
          onOpenChange={setOffboardOpen}
        />
      )}
    </>
  );
}
