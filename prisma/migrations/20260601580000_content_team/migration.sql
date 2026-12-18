-- Content module config: curated content team (assignee allowlist)
CREATE TABLE IF NOT EXISTS "ContentConfig" (
    "id" TEXT NOT NULL,
    "teamIds" TEXT NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentConfig_pkey" PRIMARY KEY ("id")
);
