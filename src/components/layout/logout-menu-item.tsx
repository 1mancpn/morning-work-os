"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { signOutAction } from "@/lib/actions/auth";

export function LogoutMenuItem() {
  const [pending, start] = useTransition();

  return (
    <DropdownMenuItem
      disabled={pending}
      onSelect={(e) => {
        e.preventDefault();
        start(async () => {
          await signOutAction();
        });
      }}
      className="cursor-pointer"
    >
      <LogOut className="mr-2 size-4" />
      {pending ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}
    </DropdownMenuItem>
  );
}
