/** Trims a product label and collapses its inner whitespace. */
export function normalizeProductLabel(label: string): string {
  return label.trim().replaceAll(/\s+/gu, ' ');
}

/**
 * Key telling whether two labels name the same product: case and surrounding
 * or repeated whitespace do not matter.
 */
export function productLabelKey(label: string): string {
  return normalizeProductLabel(label).toLocaleLowerCase();
}

/** Key to search labels: like {@link productLabelKey}, accents ignored too. */
export function productSearchKey(label: string): string {
  return productLabelKey(label)
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '');
}
