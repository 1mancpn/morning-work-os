-- Dynamic per-project boards.
-- 1) Task.board: enum TaskBoard -> TEXT (existing values BA/DEV/OPS/TESTER/UX_UI preserved as text)
ALTER TABLE "Task" ALTER COLUMN "board" TYPE TEXT USING "board"::text;

-- 2) ProjectBoard table
CREATE TABLE "ProjectBoard" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'zinc',
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProjectBoard_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProjectBoard_projectId_key_key" ON "ProjectBoard"("projectId", "key");
CREATE INDEX "ProjectBoard_projectId_order_idx" ON "ProjectBoard"("projectId", "order");
ALTER TABLE "ProjectBoard" ADD CONSTRAINT "ProjectBoard_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3) Implicit M2M join table for Project.boardManagers <-> User.manageBoardProjects.
--    Prisma orders relation models alphabetically: A = Project, B = User.
CREATE TABLE "_ProjectBoardManagers" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);
CREATE UNIQUE INDEX "_ProjectBoardManagers_AB_unique" ON "_ProjectBoardManagers"("A", "B");
CREATE INDEX "_ProjectBoardManagers_B_index" ON "_ProjectBoardManagers"("B");
ALTER TABLE "_ProjectBoardManagers" ADD CONSTRAINT "_ProjectBoardManagers_A_fkey"
    FOREIGN KEY ("A") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_ProjectBoardManagers" ADD CONSTRAINT "_ProjectBoardManagers_B_fkey"
    FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4) Seed the 5 default boards for every existing project (key = legacy enum value,
--    so existing Task.board values keep pointing at the right board).
INSERT INTO "ProjectBoard" ("id", "projectId", "key", "label", "color", "order")
SELECT p."id" || ':' || d.key, p."id", d.key, d.label, d.color, d.ord
FROM "Project" p
CROSS JOIN (VALUES
    ('BA',    'BA',     'sky',     0),
    ('UX_UI', 'UX/UI',  'violet',  1),
    ('DEV',   'Dev',    'blue',    2),
    ('OPS',   'Ops',    'amber',   3),
    ('TESTER','Tester', 'emerald', 4)
) AS d(key, label, color, ord);
