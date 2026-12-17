import { normalizeProductLabel, productLabelKey } from '@javel/groceries-utils';

/** What a repository knows about a stored product to plan a save. */
export type StoredProduct = {
  id: string;
  label: string;
  inList: boolean;
};

export type ProductSavePlan = {
  /** Products of the history put back in the list, by position in the request. */
  restore: { id: string; position: number }[];
  /** New products, by position in the request. */
  create: { label: string; position: number }[];
  /** Products leaving the list for its history. */
  remove: string[];
};

/**
 * Plans how to turn the stored products of a list into `labels`. Labels naming
 * the same product (see `productLabelKey`) are merged; products already in the
 * list keep their place and their checked state.
 */
export function planProductSave(
  stored: readonly StoredProduct[],
  labels: readonly string[],
): ProductSavePlan {
  const storedByKey = new Map(stored.map((product) => [productLabelKey(product.label), product]));
  const wanted = new Set<string>();
  const plan: ProductSavePlan = { restore: [], create: [], remove: [] };

  for (const [position, label] of labels.entries()) {
    const key = productLabelKey(label);
    if (wanted.has(key)) {
      continue;
    }
    wanted.add(key);
    const product = storedByKey.get(key);
    if (product === undefined) {
      plan.create.push({ label: normalizeProductLabel(label), position });
    } else if (!product.inList) {
      plan.restore.push({ id: product.id, position });
    }
  }

  for (const product of stored) {
    if (product.inList && !wanted.has(productLabelKey(product.label))) {
      plan.remove.push(product.id);
    }
  }
  return plan;
}
