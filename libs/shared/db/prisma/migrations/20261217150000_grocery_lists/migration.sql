-- CreateTable
CREATE TABLE "grocery_list" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grocery_list_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grocery_product" (
    "id" TEXT NOT NULL,
    "groceryListId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "inList" BOOLEAN NOT NULL DEFAULT true,
    "checkedAt" TIMESTAMP(3),
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grocery_product_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "grocery_list_ownerId_createdAt_id_idx" ON "grocery_list"("ownerId", "createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "grocery_product_groceryListId_addedAt_idx" ON "grocery_product"("groceryListId", "addedAt");

-- CreateIndex
CREATE UNIQUE INDEX "grocery_product_groceryListId_label_key" ON "grocery_product"("groceryListId", "label");

-- AddForeignKey
ALTER TABLE "grocery_list" ADD CONSTRAINT "grocery_list_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grocery_product" ADD CONSTRAINT "grocery_product_groceryListId_fkey" FOREIGN KEY ("groceryListId") REFERENCES "grocery_list"("id") ON DELETE CASCADE ON UPDATE CASCADE;

