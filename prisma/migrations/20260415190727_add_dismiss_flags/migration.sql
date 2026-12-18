-- AlterTable
ALTER TABLE "User" ADD COLUMN     "guideBannerDismissed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "weeklyStatusDismissedAt" TIMESTAMP(3);
