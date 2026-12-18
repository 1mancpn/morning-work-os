-- Project lifecycle phase: DEV (developing) -> GOLIVE (delivered) -> MA (maintenance).
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "phase" TEXT NOT NULL DEFAULT 'DEV';
