-- Multiple assignees per task (M2M). Primary assigneeId kept for KPIs/my-tasks.
CREATE TABLE "_TaskAssignees" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);
CREATE UNIQUE INDEX "_TaskAssignees_AB_unique" ON "_TaskAssignees"("A", "B");
CREATE INDEX "_TaskAssignees_B_index" ON "_TaskAssignees"("B");
ALTER TABLE "_TaskAssignees" ADD CONSTRAINT "_TaskAssignees_A_fkey" FOREIGN KEY ("A") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_TaskAssignees" ADD CONSTRAINT "_TaskAssignees_B_fkey" FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: existing primary assignee becomes a member of the assignees set
INSERT INTO "_TaskAssignees" ("A", "B") SELECT "id", "assigneeId" FROM "Task";
