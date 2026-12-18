import { redirect } from "next/navigation";

export default function AdminLeavesRedirect() {
  redirect("/admin/approvals?tab=leaves");
}
