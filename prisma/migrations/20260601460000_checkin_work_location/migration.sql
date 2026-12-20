-- Per check-in work location: onsite vs WFH (required on new check-ins; nullable for historical rows).
DO $$ BEGIN
    CREATE TYPE "WorkLocation" AS ENUM ('ONSITE', 'WFH');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "CheckIn" ADD COLUMN IF NOT EXISTS "workLocation" "WorkLocation";
