-- AlterTable: ภาษีหัก ณ ที่จ่าย + วันที่ลูกค้ายอมรับใบเสนอราคา
ALTER TABLE "SalesDocument" ADD COLUMN "acceptedAt" TIMESTAMP(3),
ADD COLUMN "whtAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "whtRate" DECIMAL(5,2) NOT NULL DEFAULT 0;
