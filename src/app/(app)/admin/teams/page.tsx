import { redirect } from "next/navigation";

export default function AdminTeamsRedirect() {
  redirect("/admin/people?tab=teams");
}
