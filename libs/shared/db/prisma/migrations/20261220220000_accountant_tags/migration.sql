-- CreateEnum
CREATE TYPE "AccountantTagColor" AS ENUM ('RED', 'ORANGE', 'YELLOW', 'GREEN', 'TEAL', 'BLUE', 'PURPLE', 'PINK');

-- CreateTable
CREATE TABLE "accountant_tag" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" "AccountantTagColor" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accountant_tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accountant_transaction_tag" (
    "transactionId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "accountant_transaction_tag_pkey" PRIMARY KEY ("transactionId","tagId")
);

-- CreateIndex
CREATE UNIQUE INDEX "accountant_tag_ownerId_name_key" ON "accountant_tag"("ownerId", "name");

-- CreateIndex
CREATE INDEX "accountant_transaction_tag_tagId_idx" ON "accountant_transaction_tag"("tagId");

-- AddForeignKey
ALTER TABLE "accountant_tag" ADD CONSTRAINT "accountant_tag_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_transaction_tag" ADD CONSTRAINT "accountant_transaction_tag_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "accountant_transaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accountant_transaction_tag" ADD CONSTRAINT "accountant_transaction_tag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "accountant_tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

