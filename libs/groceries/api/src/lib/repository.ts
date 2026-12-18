import type {
  GroceryListDetail,
  GroceryListPage,
  GroceryListSummary,
  GroceryProduct,
  GroceryProductSelection,
  UpdateGroceryProductBody,
} from '@javel/groceries-utils';

/** The signed-in user, as far as the lists need to know. */
export type GroceryUser = {
  id: string;
  /** In lower case; null when unverified, which gives access to no shared list. */
  email: string | null;
};

/** Everyone who can access a list. */
export type GroceryListAudience = {
  ownerId: string;
  /** Emails the list is shared with, signed up or not. */
  emails: string[];
};

/** Why a list was not shared. */
export type ShareRefusal = 'OWN_EMAIL' | 'TOO_MANY_MEMBERS';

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
 * Storage of grocery lists. Every method only reaches the lists `user` can access, and
 * returns `null` for any other list, as if it did not exist. Those marked "owner only" do the
 * same for the lists shared with `user`.
 */
export type GroceryRepository = {
  listGroceryLists(user: GroceryUser, options: ListGroceryListsOptions): Promise<GroceryListPage>;
  createGroceryList(user: GroceryUser, name: string): Promise<GroceryListSummary>;
  getGroceryList(user: GroceryUser, groceryListId: string): Promise<GroceryListDetail | null>;
  /** Owner only. */
  renameGroceryList(
    user: GroceryUser,
    groceryListId: string,
    name: string,
  ): Promise<GroceryListDetail | null>;
  /** Owner only. Deletes the list and its products; false when the list cannot be reached. */
  deleteGroceryList(user: GroceryUser, groceryListId: string): Promise<boolean>;
  /**
   * Puts the products named by `labels` in the list, leaving the others as they are; puts
   * those to `check` in the cart, and takes those to `uncheck` out of it.
   */
  saveProducts(
    user: GroceryUser,
    groceryListId: string,
    selection: GroceryProductSelection,
  ): Promise<GroceryListDetail | null>;
  /**
   * Owner only. Deletes a product from the list for good, history included; false when the product
   * cannot be reached.
   */
  deleteProduct(user: GroceryUser, groceryListId: string, productId: string): Promise<boolean>;
  /**
   * Owner only. Changes the name and details of a product in the list; `LABEL_TAKEN` when another product
   * of the list, history included, has that name.
   */
  updateProduct(
    user: GroceryUser,
    groceryListId: string,
    productId: string,
    changes: UpdateGroceryProductBody,
  ): Promise<GroceryProduct | 'LABEL_TAKEN' | null>;
  setProductChecked(
    user: GroceryUser,
    groceryListId: string,
    productId: string,
    checked: boolean,
  ): Promise<GroceryProduct | null>;
  /** Checks, or unchecks, every product in the list; those already so keep their state. */
  setAllProductsChecked(
    user: GroceryUser,
    groceryListId: string,
    checked: boolean,
  ): Promise<GroceryListDetail | null>;
  /** Owner only. Shares the list with `emails`, besides those it already is shared with. */
  shareGroceryList(
    user: GroceryUser,
    groceryListId: string,
    emails: readonly string[],
  ): Promise<GroceryListDetail | ShareRefusal | null>;
  /** Owner only. Stops sharing the list with a person; null when the share does not exist. */
  removeShare(
    user: GroceryUser,
    groceryListId: string,
    shareId: string,
  ): Promise<GroceryListDetail | null>;
  /** Takes the user out of a list shared with them; false when it is not. */
  leaveGroceryList(user: GroceryUser, groceryListId: string): Promise<boolean>;
  /** Who can access a list, whoever asks; null when it does not exist. */
  getAudience(groceryListId: string): Promise<GroceryListAudience | null>;
};
