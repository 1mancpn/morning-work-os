import { redirect } from "next/navigation";

export default function CeoTeamsRedirect() {
  redirect("/admin/people?tab=employees");
}
