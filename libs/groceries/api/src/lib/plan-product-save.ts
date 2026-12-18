import {
  normalizeProductLabel,
  productLabelKey,
  type GroceryProductSelection,
} from '@javel/groceries-utils';

/** What a repository knows about a stored product to plan a save. */
export type StoredProduct = {
  id: string;
  label: string;
  inList: boolean;
  /** When it was put in the cart; null while it is still to buy. */
  checkedAt: Date | null;
};

export type ProductSavePlan = {
  /** Products of the history or of the cart put back among those to buy, by position in the request. */
  restore: { id: string; position: number }[];
  /** New products, by position in the request. */
  create: { label: string; position: number; checked: boolean }[];
  /** Stored products to put in the cart, once restored if they are. */
  check: string[];
  /** Products leaving the list for its history. */
  remove: string[];
};

/**
 * Plans how to turn the stored products of a list into `labels`. Labels naming
 * the same product (see `productLabelKey`) are merged; products already in the
 * list keep their place and their checked state, unless `check` or `uncheck` changes it.
 */
export function planProductSave(
  stored: readonly StoredProduct[],
  { labels, check, uncheck }: GroceryProductSelection,
): ProductSavePlan {
  const storedByKey = new Map(stored.map((product) => [productLabelKey(product.label), product]));
  const toCheck = new Set(check.map(productLabelKey));
  const toUncheck = new Set(uncheck.map(productLabelKey));
  const wanted = new Set<string>();
  const plan: ProductSavePlan = { restore: [], create: [], check: [], remove: [] };

  for (const [position, label] of labels.entries()) {
    const key = productLabelKey(label);
    if (wanted.has(key)) {
      continue;
    }
    wanted.add(key);
    const product = storedByKey.get(key);
    if (product === undefined) {
      plan.create.push({
        label: normalizeProductLabel(label),
        position,
        checked: toCheck.has(key),
      });
    } else {
      if (!product.inList || (product.checkedAt !== null && toUncheck.has(key))) {
        plan.restore.push({ id: product.id, position });
      }
      if (toCheck.has(key) && (!product.inList || product.checkedAt === null)) {
        plan.check.push(product.id);
      }
    }
  }

  for (const product of stored) {
    if (product.inList && !wanted.has(productLabelKey(product.label))) {
      plan.remove.push(product.id);
    }
  }
  return plan;
}
