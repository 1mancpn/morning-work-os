import { redirect } from "next/navigation";

// Legacy redirect — /tasks now has a view toggle
export default function KanbanPage() {
  redirect("/tasks?view=kanban");
}
