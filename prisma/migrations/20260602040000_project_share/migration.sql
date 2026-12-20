-- Public share links for project boards (view / edit, revocable).
CREATE TABLE IF NOT EXISTS "ProjectShare" (
  "id" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "mode" TEXT NOT NULL DEFAULT 'VIEW',
  "label" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "ProjectShare_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProjectShare_token_key" ON "ProjectShare"("token");
CREATE INDEX IF NOT EXISTS "ProjectShare_projectId_idx" ON "ProjectShare"("projectId");
ALTER TABLE "ProjectShare" ADD CONSTRAINT "ProjectShare_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
