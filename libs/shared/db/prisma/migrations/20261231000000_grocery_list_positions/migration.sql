-- CreateTable
CREATE TABLE "grocery_list_position" (
    "groceryListId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "grocery_list_position_pkey" PRIMARY KEY ("userId","groceryListId")
);

-- CreateIndex
CREATE INDEX "grocery_list_position_groceryListId_idx" ON "grocery_list_position"("groceryListId");

-- AddForeignKey
ALTER TABLE "grocery_list_position" ADD CONSTRAINT "grocery_list_position_groceryListId_fkey" FOREIGN KEY ("groceryListId") REFERENCES "grocery_list"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grocery_list_position" ADD CONSTRAINT "grocery_list_position_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
