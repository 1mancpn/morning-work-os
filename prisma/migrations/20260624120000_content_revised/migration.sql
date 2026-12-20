-- Content module: add "แก้ไขรอตรวจสอบ" (revised, awaiting re-review) workflow status.
-- Placed before READY so the kanban column sits after NEEDS_REVISION (รอแก้ไข → แก้ไขรอตรวจสอบ → เสร็จรอเผยแพร่).
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'REVISED' BEFORE 'READY';
