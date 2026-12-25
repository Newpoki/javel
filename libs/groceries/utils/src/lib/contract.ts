import { orderedIdsSchema } from '@javel/shared-utils/order';
import {
  personSchema,
  shareAccessSchema,
  sharingSchema,
  type Person,
} from '@javel/shared-utils/sharing';
import { z } from 'zod';

import { normalizeProductLabel } from './product-label.ts';

/** Contract of the grocery list API, shared by the server and the web application. */

export const GROCERY_LIST_NAME_MAX_LENGTH = 50;
export const PRODUCT_LABEL_MAX_LENGTH = 80;
export const PRODUCT_UNIT_MAX_LENGTH = 20;
export const PRODUCT_NOTES_MAX_LENGTH = 500;
/** Digits accepted before and after the decimal separator of a quantity and of a price. */
export const PRODUCT_QUANTITY_DIGITS = { integer: 5, decimal: 3 } as const;
export const PRODUCT_PRICE_DIGITS = { integer: 5, decimal: 2 } as const;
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

/** What the users of a list see of each other. */
export type GroceryPerson = Person;

export const groceryListSummarySchema = shareAccessSchema.extend({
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

/** The lists of the user, in the order they want to see them; maybe the first ones only. */
export const groceryListOrderBodySchema = z.object({ groceryListIds: orderedIdsSchema });
export type GroceryListOrderBody = z.infer<typeof groceryListOrderBodySchema>;

/** What may be told about a product besides its name; null when it is not. */
export const groceryProductDetailsSchema = z.object({
  quantity: z.number().nullable(),
  /** Unit of the quantity, e.g. `kg`. */
  unit: z.string().nullable(),
  notes: z.string().nullable(),
  /** Price of one unit, in euros. */
  price: z.number().nullable(),
});
export type GroceryProductDetails = z.infer<typeof groceryProductDetailsSchema>;

/** Details of a product nothing was told about yet. */
export const NO_PRODUCT_DETAILS: GroceryProductDetails = {
  quantity: null,
  unit: null,
  notes: null,
  price: null,
};

export const groceryProductSchema = groceryProductDetailsSchema.extend({
  id: z.string(),
  label: z.string(),
  /** False for products of the list's history, only suggested when adding products. */
  inList: z.boolean(),
  /** True once the product is in the cart. */
  checked: z.boolean(),
  /** Who last put the product in the list; null when their account is gone. */
  addedBy: personSchema.nullable(),
});
export type GroceryProduct = z.infer<typeof groceryProductSchema>;

export const groceryListDetailSchema = sharingSchema.extend({
  id: z.string(),
  name: z.string(),
  /** Every product ever added to the list, in the order they were added. */
  products: z.array(groceryProductSchema),
});
export type GroceryListDetail = z.infer<typeof groceryListDetailSchema>;

/** Products to put in a list, or to change in it; its other products stay as they are. */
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

/** A positive number with a bounded number of digits; extra decimals are rounded. */
const boundedNumber = ({ integer, decimal }: { integer: number; decimal: number }) =>
  z
    .number()
    .min(0)
    .transform((value) => Number(value.toFixed(decimal)))
    .pipe(z.number().lt(10 ** integer));

/** An optional text, trimmed; a blank one is the same as none. */
const optionalText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .transform((value) => (value === '' ? null : value))
    .nullable();

/** Everything that can be changed in a product, sent as a whole. */
export const updateGroceryProductBodySchema = z.object({
  label: productLabelSchema,
  quantity: boundedNumber(PRODUCT_QUANTITY_DIGITS).nullable(),
  unit: optionalText(PRODUCT_UNIT_MAX_LENGTH),
  notes: optionalText(PRODUCT_NOTES_MAX_LENGTH),
  price: boundedNumber(PRODUCT_PRICE_DIGITS).nullable(),
});
export type UpdateGroceryProductBody = z.infer<typeof updateGroceryProductBodySchema>;

export const setProductCheckedBodySchema = z.object({ checked: z.boolean() });
export type SetProductCheckedBody = z.infer<typeof setProductCheckedBodySchema>;

/** Checks, or unchecks, every product of the list at once. */
export const setAllProductsCheckedBodySchema = z.object({ checked: z.boolean() });
export type SetAllProductsCheckedBody = z.infer<typeof setAllProductsCheckedBodySchema>;

export const groceryListShareParamsSchema = groceryListParamsSchema.extend({
  shareId: z.string().min(1),
});

/** Tells the people of a shared list that it changed, or that they may have lost access to it. */
export const groceryListEventSchema = z.object({ groceryListId: z.string() });
export type GroceryListEvent = z.infer<typeof groceryListEventSchema>;
