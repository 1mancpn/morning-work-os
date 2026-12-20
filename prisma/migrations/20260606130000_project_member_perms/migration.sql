-- Per-member project capability toggles (สิทธิ์รายคนต่อโปรเจกต์): JSON { [userId]: capKey[] }.
ALTER TABLE "Project" ADD COLUMN "memberPerms" TEXT;
