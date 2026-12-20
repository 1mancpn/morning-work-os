import { auth } from "@/lib/auth";
import { PageHeader } from "@/components/layout/page-header";
import { getMyProjects, getGoLiveStats } from "@/lib/projects/projects";
import { ProjectsGrid } from "@/components/projects/projects-grid";
import { GoLiveStatsBar } from "@/components/projects/golive-stats-bar";
import { FolderKanban } from "lucide-react";

export default async function MyProjectsPage() {
  const session = await auth();
  const [projects, goLiveStats] = await Promise.all([
    getMyProjects(session!.user.id),
    getGoLiveStats(session!.user.id),
  ]);

  const ownedCount = projects.filter((p) => p.owned).length;

  return (
    <div className="space-y-6">
      <PageHeader
        emoji="rocket"
        title="โปรเจกต์ของฉัน"
        description={
          projects.length === 0
            ? "โปรเจกต์ที่คุณได้รับเข้าร่วม"
            : `${projects.length} โปรเจกต์ที่คุณเข้าร่วม${ownedCount > 0 ? ` · เป็นเจ้าของ ${ownedCount}` : ""}`
        }
      />

      <GoLiveStatsBar stats={goLiveStats} />

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-tint/10 bg-tint/[0.02] py-16 text-center">
          <FolderKanban className="size-10 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            ยังไม่ได้เข้าร่วมโปรเจกต์ใด — เมื่อ admin เพิ่มคุณเป็นผู้เกี่ยวข้องในโปรเจกต์ จะแสดงที่นี่
          </p>
        </div>
      ) : (
        <ProjectsGrid projects={projects} />
      )}
    </div>
  );
}
