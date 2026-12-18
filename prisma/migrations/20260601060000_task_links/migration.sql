-- Related links per task (prod / uat / figma / repo ...) stored as JSON array of {label,url}
ALTER TABLE "Task" ADD COLUMN "links" JSONB;
