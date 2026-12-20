-- เพิ่มช่องทาง LINE OA (LINE Official Account) ให้ content channels
ALTER TYPE "ChannelPlatform" ADD VALUE IF NOT EXISTS 'LINE_OA';
