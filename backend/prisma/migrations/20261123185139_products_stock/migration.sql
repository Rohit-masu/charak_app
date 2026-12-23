-- CreateEnum
CREATE TYPE "stock_move_type" AS ENUM ('RECEIPT', 'ADJUSTMENT');

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "sku" TEXT,
    "category" TEXT,
    "description" TEXT,
    "pack_size" TEXT NOT NULL DEFAULT '',
    "mrp" DECIMAL(12,2),
    "price" DECIMAL(12,2) NOT NULL,
    "gst_rate" DECIMAL(5,2) NOT NULL,
    "hsn" TEXT,
    "low_stock_threshold" INTEGER NOT NULL DEFAULT 10,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_batches" (
    "id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "batch_no" TEXT NOT NULL,
    "mfg_date" DATE,
    "expiry_date" DATE NOT NULL,
    "qty_available" INTEGER NOT NULL,
    "purchase_cost" DECIMAL(12,2),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "product_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" BIGSERIAL NOT NULL,
    "batch_id" UUID NOT NULL,
    "type" "stock_move_type" NOT NULL,
    "qty" INTEGER NOT NULL,
    "reason" TEXT,
    "request_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku");

-- CreateIndex
CREATE INDEX "product_batches_expiry_date_idx" ON "product_batches"("expiry_date");

-- CreateIndex
CREATE UNIQUE INDEX "product_batches_product_id_batch_no_key" ON "product_batches"("product_id", "batch_no");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_request_id_key" ON "stock_movements"("request_id");

-- CreateIndex
CREATE INDEX "stock_movements_batch_id_id_idx" ON "stock_movements"("batch_id", "id");

-- AddForeignKey
ALTER TABLE "product_batches" ADD CONSTRAINT "product_batches_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "product_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules the database enforces whatever the application does
ALTER TABLE "product_batches"
  ADD CONSTRAINT "product_batches_qty_not_negative" CHECK ("qty_available" >= 0),
  ADD CONSTRAINT "product_batches_dates" CHECK ("mfg_date" IS NULL OR "mfg_date" < "expiry_date"),
  ADD CONSTRAINT "product_batches_cost" CHECK ("purchase_cost" >= 0);
ALTER TABLE "products"
  ADD CONSTRAINT "products_prices" CHECK ("price" >= 0 AND "mrp" >= 0 AND "gst_rate" BETWEEN 0 AND 100),
  ADD CONSTRAINT "products_low_stock" CHECK ("low_stock_threshold" >= 0);
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_qty" CHECK ("qty" <> 0);
CREATE UNIQUE INDEX "products_name_pack_key" ON "products" (lower("name"), lower("pack_size"));

-- Where roles already exist, let MRs see products. New installations get this from the seed.
INSERT INTO "role_permissions" ("role_id", "permission")
SELECT "id", 'products.view' FROM "roles" WHERE "key" = 'MR'
ON CONFLICT DO NOTHING;
