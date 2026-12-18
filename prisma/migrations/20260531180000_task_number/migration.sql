-- Auto-increment running number for tasks (countable / auditable card number).

-- Sequence backing the autoincrement default
CREATE SEQUENCE "Task_number_seq";

-- Add the column (nullable first so we can backfill existing rows)
ALTER TABLE "Task" ADD COLUMN "number" INTEGER;

-- Backfill existing rows in creation order
WITH ordered AS (
  SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt" ASC, "id" ASC) AS rn
  FROM "Task"
)
UPDATE "Task" t SET "number" = o.rn FROM ordered o WHERE t."id" = o."id";

-- Advance the sequence past the highest existing number
-- demo copy: works on an empty table too (setval 0 is out of bounds)
SELECT setval('"Task_number_seq"', GREATEST((SELECT COALESCE(MAX("number"), 0) FROM "Task"), 1), (SELECT COUNT(*) > 0 FROM "Task"));

-- Enforce NOT NULL + default from the sequence for future inserts
ALTER TABLE "Task" ALTER COLUMN "number" SET NOT NULL;
ALTER TABLE "Task" ALTER COLUMN "number" SET DEFAULT nextval('"Task_number_seq"');
ALTER SEQUENCE "Task_number_seq" OWNED BY "Task"."number";

-- Unique index (matches @unique)
CREATE UNIQUE INDEX "Task_number_key" ON "Task"("number");
