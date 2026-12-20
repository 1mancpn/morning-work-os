-- CreateEnum
CREATE TYPE "TaskBoard" AS ENUM ('BA', 'DEV', 'OPS', 'TESTER', 'UX_UI');

-- AlterTable
ALTER TABLE "Task" ADD COLUMN "board" "TaskBoard";
