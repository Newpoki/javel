import type {
  GroceryListDetail,
  GroceryListPage,
  GroceryListSummary,
  GroceryProduct,
  GroceryProductSelection,
  UpdateGroceryProductBody,
} from '@javel/groceries-utils';

/** Where a page of grocery lists starts: after the list created at `createdAt` with `id`. */
export type GroceryListCursor = {
  createdAt: Date;
  id: string;
};

export type ListGroceryListsOptions = {
  cursor?: GroceryListCursor | undefined;
  limit: number;
};

/**
 * Storage of grocery lists. Every method only reaches the lists `userId` can
 * access, and returns `null` for any other list, as if it did not exist.
 */
export type GroceryRepository = {
  listGroceryLists(userId: string, options: ListGroceryListsOptions): Promise<GroceryListPage>;
  createGroceryList(userId: string, name: string): Promise<GroceryListSummary>;
  getGroceryList(userId: string, groceryListId: string): Promise<GroceryListDetail | null>;
  renameGroceryList(
    userId: string,
    groceryListId: string,
    name: string,
  ): Promise<GroceryListDetail | null>;
  /** Deletes the list and its products; false when the list cannot be reached. */
  deleteGroceryList(userId: string, groceryListId: string): Promise<boolean>;
  /**
   * Puts the products named by `labels` in the list, leaving the others as they are; puts
   * those to `check` in the cart, and takes those to `uncheck` out of it.
   */
  saveProducts(
    userId: string,
    groceryListId: string,
    selection: GroceryProductSelection,
  ): Promise<GroceryListDetail | null>;
  /**
   * Deletes a product from the list for good, history included; false when the product
   * cannot be reached.
   */
  deleteProduct(userId: string, groceryListId: string, productId: string): Promise<boolean>;
  /**
   * Changes the name and details of a product in the list; `LABEL_TAKEN` when another product
   * of the list, history included, has that name.
   */
  updateProduct(
    userId: string,
    groceryListId: string,
    productId: string,
    changes: UpdateGroceryProductBody,
  ): Promise<GroceryProduct | 'LABEL_TAKEN' | null>;
  setProductChecked(
    userId: string,
    groceryListId: string,
    productId: string,
    checked: boolean,
  ): Promise<GroceryProduct | null>;
  /** Checks, or unchecks, every product in the list; those already so keep their state. */
  setAllProductsChecked(
    userId: string,
    groceryListId: string,
    checked: boolean,
  ): Promise<GroceryListDetail | null>;
};
