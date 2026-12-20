-- DropForeignKey
ALTER TABLE "LeaveRequest" DROP CONSTRAINT "LeaveRequest_userId_fkey";

-- CreateTable
CREATE TABLE "KpiTarget" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "onTimeRate" INTEGER NOT NULL DEFAULT 80,
    "cycleHours" INTEGER NOT NULL DEFAULT 48,
    "throughputWeekly" INTEGER NOT NULL DEFAULT 5,
    "goalsHitRate" INTEGER NOT NULL DEFAULT 70,
    "checkinStreak" INTEGER NOT NULL DEFAULT 5,
    "attendanceRate" INTEGER NOT NULL DEFAULT 85,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KpiTarget_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "KpiTarget_userId_key" ON "KpiTarget"("userId");

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
