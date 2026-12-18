CREATE TABLE "Position" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Position_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Position_name_key" ON "Position"("name");
CREATE INDEX "Position_active_order_idx" ON "Position"("active", "order");

CREATE TABLE "Department" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");
CREATE INDEX "Department_active_order_idx" ON "Department"("active", "order");

-- Seed common defaults
INSERT INTO "Position" ("id","name","order") VALUES
  ('pos_eng','Engineer',10),
  ('pos_seng','Senior Engineer',20),
  ('pos_lead','Tech Lead',30),
  ('pos_pm','Product Manager',40),
  ('pos_design','Designer',50),
  ('pos_qa','QA Engineer',60),
  ('pos_ops','Operations',70),
  ('pos_mkt','Marketing',80),
  ('pos_sales','Sales',90),
  ('pos_hr','HR',100),
  ('pos_finance','Finance',110),
  ('pos_other','Other',999);

INSERT INTO "Department" ("id","name","order") VALUES
  ('dep_eng','Engineering',10),
  ('dep_product','Product',20),
  ('dep_design','Design',30),
  ('dep_marketing','Marketing',40),
  ('dep_sales','Sales',50),
  ('dep_ops','Operations',60),
  ('dep_hr','People',70),
  ('dep_finance','Finance',80),
  ('dep_exec','Executive',90);
