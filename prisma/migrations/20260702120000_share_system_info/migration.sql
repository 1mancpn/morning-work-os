-- Add system-info blob shown on the public share page (stack, FE/BE links, PIN-gated credentials)
ALTER TABLE "Project" ADD COLUMN "shareSystemInfo" TEXT;
