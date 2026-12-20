-- Per-project running code (e.g. PRJ-12), separate sequence per project.
ALTER TABLE "Task" ADD COLUMN "projectSeq" INTEGER;
ALTER TABLE "Task" ADD COLUMN "code" TEXT;

-- Backfill: number each project's tasks by creation order, code = <SLUG>-<seq>
WITH seq AS (
  SELECT t."id",
         UPPER(p."slug") AS slug,
         ROW_NUMBER() OVER (PARTITION BY t."projectId" ORDER BY t."createdAt" ASC, t."id" ASC) AS rn
  FROM "Task" t
  JOIN "Project" p ON p."id" = t."projectId"
  WHERE t."projectId" IS NOT NULL
)
UPDATE "Task" t
SET "projectSeq" = s.rn,
    "code" = s.slug || '-' || s.rn
FROM seq s
WHERE t."id" = s."id";
