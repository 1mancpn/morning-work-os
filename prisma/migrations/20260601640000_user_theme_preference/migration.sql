-- Per-user light/dark theme preference (follows the account across devices).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "themePreference" TEXT NOT NULL DEFAULT 'dark';
