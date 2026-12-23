-- CreateEnum
CREATE TYPE "doctor_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "photo_kind" AS ENUM ('DOCTOR', 'CLINIC', 'VISITING_CARD', 'OTHER');

-- CreateEnum
CREATE TYPE "visit_outcome" AS ENUM ('MET', 'NOT_AVAILABLE', 'ORDER_TAKEN');

-- CreateTable
CREATE TABLE "doctors" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "clinic_name" TEXT NOT NULL,
    "speciality" TEXT,
    "phone" TEXT NOT NULL,
    "whatsapp" TEXT,
    "email" TEXT,
    "address" TEXT,
    "area" TEXT,
    "city" TEXT NOT NULL,
    "pincode" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "status" "doctor_status" NOT NULL DEFAULT 'PENDING',
    "rejection_reason" TEXT,
    "consent_at" TIMESTAMPTZ(3) NOT NULL,
    "assigned_mr_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "decided_by_id" UUID,
    "decided_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "request_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photos" (
    "id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "doctor_id" UUID,
    "kind" "photo_kind",
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visits" (
    "id" UUID NOT NULL,
    "mr_id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "checkin_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "accuracy_m" INTEGER NOT NULL,
    "distance_m" INTEGER,
    "outcome" "visit_outcome" NOT NULL,
    "notes" TEXT,
    "next_visit_date" DATE,
    "request_id" UUID NOT NULL,

    CONSTRAINT "visits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "doctors_request_id_key" ON "doctors"("request_id");

-- CreateIndex
CREATE INDEX "doctors_assigned_mr_id_status_idx" ON "doctors"("assigned_mr_id", "status");

-- CreateIndex
CREATE INDEX "doctors_status_idx" ON "doctors"("status");

-- CreateIndex
CREATE INDEX "photos_uploaded_by_id_created_at_idx" ON "photos"("uploaded_by_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "photos_doctor_id_kind_key" ON "photos"("doctor_id", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "visits_request_id_key" ON "visits"("request_id");

-- CreateIndex
CREATE INDEX "visits_mr_id_checkin_at_idx" ON "visits"("mr_id", "checkin_at");

-- CreateIndex
CREATE INDEX "visits_doctor_id_checkin_at_idx" ON "visits"("doctor_id", "checkin_at");

-- CreateIndex
CREATE INDEX "visits_checkin_at_idx" ON "visits"("checkin_at");

-- AddForeignKey
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_assigned_mr_id_fkey" FOREIGN KEY ("assigned_mr_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photos" ADD CONSTRAINT "photos_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_mr_id_fkey" FOREIGN KEY ("mr_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules the database enforces whatever the application does
ALTER TABLE "doctors"
  ADD CONSTRAINT "doctors_location" CHECK (("lat" IS NULL) = ("lng" IS NULL)),
  ADD CONSTRAINT "doctors_rejection" CHECK (("status" = 'REJECTED') = ("rejection_reason" IS NOT NULL)),
  ADD CONSTRAINT "doctors_decision" CHECK (("status" = 'PENDING') = ("decided_at" IS NULL));
ALTER TABLE "photos" ADD CONSTRAINT "photos_kind" CHECK (("doctor_id" IS NULL) = ("kind" IS NULL));

-- Where roles already exist. New installations get these from the seed.
INSERT INTO "role_permissions" ("role_id", "permission")
SELECT r."id", p."permission"
FROM "roles" r
JOIN (VALUES
  ('MR', 'dashboard.view'), ('MR', 'doctors.own'), ('MR', 'visits.own'),
  ('TL', 'doctors.team'), ('TL', 'visits.team'),
  ('DELIVERY', 'dashboard.view')
) AS p("role_key", "permission") ON p."role_key" = r."key"
ON CONFLICT DO NOTHING;
