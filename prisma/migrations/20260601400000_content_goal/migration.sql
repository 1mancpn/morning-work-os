-- Weekly posting-cadence goals, per page (brand) or per channel.
CREATE TABLE IF NOT EXISTS "ContentGoal" (
    "id" TEXT NOT NULL,
    "pageId" TEXT,
    "channelId" TEXT,
    "postsPerWeek" INTEGER NOT NULL DEFAULT 2,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ContentGoal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ContentGoal_pageId_key" ON "ContentGoal"("pageId");
CREATE UNIQUE INDEX IF NOT EXISTS "ContentGoal_channelId_key" ON "ContentGoal"("channelId");
