-- Audit trail (anti-spoof): request IP + user-agent captured at check-in time.
ALTER TABLE "CheckIn" ADD COLUMN IF NOT EXISTS "ipAddress" TEXT;
ALTER TABLE "CheckIn" ADD COLUMN IF NOT EXISTS "userAgent" TEXT;
