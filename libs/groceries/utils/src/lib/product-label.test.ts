import { normalizeProductLabel, productLabelKey, productSearchKey } from './product-label.ts';

describe('product labels', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeProductLabel('  Lait   demi-écrémé ')).toBe('Lait demi-écrémé');
  });

  it('ignores case to tell products apart', () => {
    expect(productLabelKey(' Pâtes ')).toBe(productLabelKey('PÂTES'));
    expect(productLabelKey('Pâtes')).not.toBe(productLabelKey('Pates'));
  });

  it('ignores accents when searching', () => {
    expect(productSearchKey('Pâtes Fraîches')).toBe('pates fraiches');
  });
});
