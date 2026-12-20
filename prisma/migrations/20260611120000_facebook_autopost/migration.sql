-- Facebook auto-post: connection on Channel + publish tracking on ContentItem.
-- Additive, all-nullable / defaulted columns — safe on the live DB.

ALTER TABLE "Channel"
  ADD COLUMN "fbPageId" TEXT,
  ADD COLUMN "fbPageName" TEXT,
  ADD COLUMN "fbPageToken" TEXT,
  ADD COLUMN "fbTokenExpiresAt" TIMESTAMP(3),
  ADD COLUMN "fbConnectedAt" TIMESTAMP(3),
  ADD COLUMN "fbGroups" TEXT;

ALTER TABLE "ContentItem"
  ADD COLUMN "autoPublish" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "caption" TEXT,
  ADD COLUMN "fbPostId" TEXT,
  ADD COLUMN "fbPostedAt" TIMESTAMP(3),
  ADD COLUMN "postError" TEXT;
