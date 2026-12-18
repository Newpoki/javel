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
/** People a list can be shared with, its owner not counted. */
export const GROCERY_LIST_MAX_MEMBERS = 20;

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
export const groceryPersonSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});
export type GroceryPerson = z.infer<typeof groceryPersonSchema>;

/**
 * The owner does anything with a list; a guest, to whom it is shared, adds, checks and unchecks
 * its products.
 */
export const groceryListRoleSchema = z.enum(['owner', 'guest']);
export type GroceryListRole = z.infer<typeof groceryListRoleSchema>;

/** Somebody a list is shared with. */
export const groceryListMemberSchema = z.object({
  /** Identifies the share, not the person. */
  id: z.string(),
  /** Only told to the owner of the list. */
  email: z.string().nullable(),
  /** Null until somebody signs in with the email, which only the owner knows about. */
  person: groceryPersonSchema.nullable(),
});
export type GroceryListMember = z.infer<typeof groceryListMemberSchema>;

/** How the user reaches a list. */
const groceryListAccessSchema = z.object({
  role: groceryListRoleSchema,
  /** Whether the list is shared with at least one person, signed up or not. */
  shared: z.boolean(),
});

export const groceryListSummarySchema = groceryListAccessSchema.extend({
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
  addedBy: groceryPersonSchema.nullable(),
});
export type GroceryProduct = z.infer<typeof groceryProductSchema>;

export const groceryListDetailSchema = groceryListAccessSchema.extend({
  id: z.string(),
  name: z.string(),
  /** Every product ever added to the list, in the order they were added. */
  products: z.array(groceryProductSchema),
  owner: groceryPersonSchema,
  members: z.array(groceryListMemberSchema),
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

/** An email as it identifies a user, whatever its case. */
export const shareEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** The emails of the people to share a list with, besides those it already is shared with. */
export const shareGroceryListBodySchema = z.object({
  emails: z.array(shareEmailSchema).min(1).max(GROCERY_LIST_MAX_MEMBERS),
});
export type ShareGroceryListBody = z.infer<typeof shareGroceryListBodySchema>;

export const groceryListShareParamsSchema = groceryListParamsSchema.extend({
  shareId: z.string().min(1),
});

/** Tells the people of a shared list that it changed, or that they may have lost access to it. */
export const groceryListEventSchema = z.object({ groceryListId: z.string() });
export type GroceryListEvent = z.infer<typeof groceryListEventSchema>;
