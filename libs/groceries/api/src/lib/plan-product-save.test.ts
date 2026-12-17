import { planProductSave } from './plan-product-save.ts';

const stored = [
  { id: 'milk', label: 'Milk', inList: true },
  { id: 'eggs', label: 'Eggs', inList: true },
  { id: 'flour', label: 'Flour', inList: false },
];

describe('planProductSave', () => {
  it('keeps, restores, creates and removes products', () => {
    expect(planProductSave(stored, ['milk', ' Flour ', 'Butter'])).toEqual({
      restore: [{ id: 'flour', position: 1 }],
      create: [{ label: 'Butter', position: 2 }],
      remove: ['eggs'],
    });
  });

  it('merges labels naming the same product', () => {
    expect(planProductSave([], ['Rice', ' rice', 'RICE  '])).toEqual({
      restore: [],
      create: [{ label: 'Rice', position: 0 }],
      remove: [],
    });
  });

  it('empties the list', () => {
    expect(planProductSave(stored, []).remove).toEqual(['milk', 'eggs']);
  });
});
