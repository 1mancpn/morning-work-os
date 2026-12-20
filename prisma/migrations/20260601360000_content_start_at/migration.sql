-- Add a separate "start" date to ContentItem (publishAt remains the go-live/done date).
ALTER TABLE "ContentItem" ADD COLUMN IF NOT EXISTS "startAt" TIMESTAMP(3);
