import { z } from 'zod';

import { normalizeProductLabel } from './product-label.ts';

/** Contract of the grocery list API, shared by the server and the web application. */

export const GROCERY_LIST_NAME_MAX_LENGTH = 50;
export const PRODUCT_LABEL_MAX_LENGTH = 80;
export const GROCERY_LISTS_PAGE_SIZE = 20;

export const groceryListNameSchema = z.string().trim().min(1).max(GROCERY_LIST_NAME_MAX_LENGTH);

export const productLabelSchema = z
  .string()
  .transform(normalizeProductLabel)
  .pipe(z.string().min(1).max(PRODUCT_LABEL_MAX_LENGTH));

export const createGroceryListBodySchema = z.object({ name: groceryListNameSchema });
export type CreateGroceryListBody = z.infer<typeof createGroceryListBodySchema>;

export const renameGroceryListBodySchema = z.object({ name: groceryListNameSchema });
export type RenameGroceryListBody = z.infer<typeof renameGroceryListBodySchema>;

export const groceryListsQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(GROCERY_LISTS_PAGE_SIZE),
});
export type GroceryListsQuery = z.input<typeof groceryListsQuerySchema>;

export const groceryListParamsSchema = z.object({ groceryListId: z.string().min(1) });

export const groceryProductParamsSchema = groceryListParamsSchema.extend({
  productId: z.string().min(1),
});

export const groceryListSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Products currently in the list, checked or not. */
  productCount: z.number().int().nonnegative(),
  /** Products of the list already in the cart. */
  checkedCount: z.number().int().nonnegative(),
});
export type GroceryListSummary = z.infer<typeof groceryListSummarySchema>;

export const groceryListPageSchema = z.object({
  items: z.array(groceryListSummarySchema),
  /** Cursor of the next page; null on the last one. */
  nextCursor: z.string().nullable(),
});
export type GroceryListPage = z.infer<typeof groceryListPageSchema>;

export const groceryProductSchema = z.object({
  id: z.string(),
  label: z.string(),
  /** False for products of the list's history, only suggested when adding products. */
  inList: z.boolean(),
  /** True once the product is in the cart. */
  checked: z.boolean(),
});
export type GroceryProduct = z.infer<typeof groceryProductSchema>;

export const groceryListDetailSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Every product ever added to the list, in the order they were added. */
  products: z.array(groceryProductSchema),
});
export type GroceryListDetail = z.infer<typeof groceryListDetailSchema>;

/** The products the list must contain; every other product goes back to the history. */
export const saveGroceryProductsBodySchema = z.object({
  labels: z.array(productLabelSchema).max(500),
  /** Those of `labels` to put in the cart. */
  check: z.array(productLabelSchema).max(500).default([]),
  /** Those of `labels` to take out of the cart, to be bought again. */
  uncheck: z.array(productLabelSchema).max(500).default([]),
});
export type SaveGroceryProductsBody = z.input<typeof saveGroceryProductsBodySchema>;
/** The same once validated, its labels normalized. */
export type GroceryProductSelection = z.output<typeof saveGroceryProductsBodySchema>;

export const setProductCheckedBodySchema = z.object({ checked: z.boolean() });
export type SetProductCheckedBody = z.infer<typeof setProductCheckedBodySchema>;

/** Checks, or unchecks, every product of the list at once. */
export const setAllProductsCheckedBodySchema = z.object({ checked: z.boolean() });
export type SetAllProductsCheckedBody = z.infer<typeof setAllProductsCheckedBodySchema>;
