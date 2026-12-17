import type {
  GroceryListDetail,
  GroceryListPage,
  GroceryListSummary,
  GroceryProduct,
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
  /** Makes `labels` the products of the list; the others go back to its history. */
  saveProducts(
    userId: string,
    groceryListId: string,
    labels: readonly string[],
  ): Promise<GroceryListDetail | null>;
  setProductChecked(
    userId: string,
    groceryListId: string,
    productId: string,
    checked: boolean,
  ): Promise<GroceryProduct | null>;
};
