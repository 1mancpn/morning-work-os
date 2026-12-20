"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomerDialog, type CustomerInput, type UserLite } from "@/components/crm/customers/customer-dialog";
import { deleteCustomer } from "@/lib/actions/crm-customers";
import { toast } from "sonner";

export function CustomerDetailActions({ customer, users }: { customer: CustomerInput; users: UserLite[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const del = () => {
    if (!confirm(`ลบลูกค้า "${customer.name}"? ข้อมูลผู้ติดต่อ/ดีล/เคสที่เกี่ยวข้องจะถูกลบด้วย`)) return;
    start(async () => {
      try {
        await deleteCustomer(customer.id);
        toast.success("ลบลูกค้าแล้ว");
        router.push("/crm/customers");
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "ล้มเหลว");
      }
    });
  };

  return (
    <div className="flex items-center gap-2">
      <CustomerDialog
        mode="edit"
        initial={customer}
        users={users}
        trigger={
          <Button type="button" size="sm" variant="outline" className="gap-1.5">
            <Pencil className="size-4" /> แก้ไข
          </Button>
        }
      />
      <Button type="button" size="sm" variant="outline" className="gap-1.5 text-rose-600 hover:text-rose-700 dark:text-rose-300" onClick={del} disabled={pending}>
        <Trash2 className="size-4" /> ลบ
      </Button>
    </div>
  );
}
