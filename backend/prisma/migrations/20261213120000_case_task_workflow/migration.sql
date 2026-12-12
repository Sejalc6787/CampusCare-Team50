ALTER TABLE "cases"
  ADD COLUMN "consent_version" VARCHAR(20),
  ADD COLUMN "consented_at" TIMESTAMPTZ,
  ADD COLUMN "submitted_at" TIMESTAMPTZ;

ALTER TABLE "tasks" ADD COLUMN "started_at" TIMESTAMPTZ;

ALTER TABLE "cases" ALTER COLUMN "summary" TYPE VARCHAR(500);

CREATE TABLE "case_support_categories" (
  "case_id" UUID NOT NULL,
  "category_id" UUID NOT NULL,
  CONSTRAINT "case_support_categories_pkey" PRIMARY KEY ("case_id", "category_id")
);

ALTER TABLE "case_support_categories"
  ADD CONSTRAINT "case_support_categories_case_id_fkey"
  FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "case_support_categories_category_id_fkey"
  FOREIGN KEY ("category_id") REFERENCES "support_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
