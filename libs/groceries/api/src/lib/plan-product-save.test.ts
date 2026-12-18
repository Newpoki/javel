import { planProductSave } from './plan-product-save.ts';

const stored = [
  { id: 'milk', label: 'Milk', inList: true, checkedAt: new Date() },
  { id: 'eggs', label: 'Eggs', inList: true, checkedAt: null },
  { id: 'flour', label: 'Flour', inList: false, checkedAt: null },
];

describe('planProductSave', () => {
  it('keeps, restores, creates and removes products', () => {
    expect(
      planProductSave(stored, { labels: ['milk', ' Flour ', 'Butter'], check: [], uncheck: [] }),
    ).toEqual({
      restore: [{ id: 'flour', position: 1 }],
      create: [{ label: 'Butter', position: 2, checked: false }],
      check: [],
      remove: ['eggs'],
    });
  });

  it('takes only products of the cart out of it', () => {
    const labels = ['Milk', 'Eggs'];

    // Eggs are still to buy: they keep their place.
    expect(planProductSave(stored, { labels, check: [], uncheck: ['milk', 'Eggs'] })).toEqual({
      restore: [{ id: 'milk', position: 0 }],
      create: [],
      check: [],
      remove: [],
    });
  });

  it('puts products in the cart: to buy, of the history or new', () => {
    const labels = ['Milk', 'Eggs', 'Flour', 'Butter'];

    expect(planProductSave(stored, { labels, check: labels, uncheck: [] })).toEqual({
      restore: [{ id: 'flour', position: 2 }],
      create: [{ label: 'Butter', position: 3, checked: true }],
      check: ['eggs', 'flour'],
      remove: [],
    });
  });

  it('merges labels naming the same product', () => {
    expect(
      planProductSave([], { labels: ['Rice', ' rice', 'RICE  '], check: [], uncheck: [] }),
    ).toEqual({
      restore: [],
      create: [{ label: 'Rice', position: 0, checked: false }],
      check: [],
      remove: [],
    });
  });

  it('empties the list', () => {
    expect(planProductSave(stored, { labels: [], check: [], uncheck: [] }).remove).toEqual([
      'milk',
      'eggs',
    ]);
  });
});
