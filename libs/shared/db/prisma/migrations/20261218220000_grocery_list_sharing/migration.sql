-- AlterTable
ALTER TABLE "grocery_product" ADD COLUMN     "addedById" TEXT;

-- CreateTable
CREATE TABLE "grocery_list_share" (
    "id" TEXT NOT NULL,
    "groceryListId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grocery_list_share_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "grocery_list_share_email_idx" ON "grocery_list_share"("email");

-- CreateIndex
CREATE UNIQUE INDEX "grocery_list_share_groceryListId_email_key" ON "grocery_list_share"("groceryListId", "email");

-- CreateIndex
CREATE INDEX "grocery_product_addedById_idx" ON "grocery_product"("addedById");

-- AddForeignKey
ALTER TABLE "grocery_list_share" ADD CONSTRAINT "grocery_list_share_groceryListId_fkey" FOREIGN KEY ("groceryListId") REFERENCES "grocery_list"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grocery_product" ADD CONSTRAINT "grocery_product_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Until now, only the owner of a list could add products to it.
UPDATE "grocery_product"
SET "addedById" = "grocery_list"."ownerId"
FROM "grocery_list"
WHERE "grocery_list"."id" = "grocery_product"."groceryListId";
