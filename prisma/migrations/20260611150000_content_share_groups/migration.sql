-- Per-post group share checklist: which groups this post is hand-shared into.
ALTER TABLE "ContentItem" ADD COLUMN "shareGroups" TEXT;
