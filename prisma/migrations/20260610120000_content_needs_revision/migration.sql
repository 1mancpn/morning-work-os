-- Content module: add "รอแก้ไข" (needs revision) workflow status.
-- Placed before READY so the kanban column sits after REVIEW (ตรวจสอบข้อมูล → รอแก้ไข → เสร็จรอเผยแพร่).
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'NEEDS_REVISION' BEFORE 'READY';
