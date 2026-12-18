import {
  createGroceryListBodySchema,
  groceryListsQuerySchema,
  saveGroceryProductsBodySchema,
} from './contract.ts';

describe('grocery list contract', () => {
  it('trims list names and rejects blank or too long ones', () => {
    expect(createGroceryListBodySchema.parse({ name: '  Weekend  ' })).toEqual({ name: 'Weekend' });
    expect(createGroceryListBodySchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(createGroceryListBodySchema.safeParse({ name: 'x'.repeat(50) }).success).toBe(true);
    expect(createGroceryListBodySchema.safeParse({ name: 'x'.repeat(51) }).success).toBe(false);
  });

  it('normalizes product labels', () => {
    expect(
      saveGroceryProductsBodySchema.parse({ labels: ['  Œufs   bio '], uncheck: [' Œufs  bio'] }),
    ).toEqual({ labels: ['Œufs bio'], check: [], uncheck: ['Œufs bio'] });
    expect(saveGroceryProductsBodySchema.safeParse({ labels: [' '] }).success).toBe(false);
  });

  it('pages lists twenty at a time by default', () => {
    expect(groceryListsQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(groceryListsQuerySchema.parse({ limit: '5', cursor: 'abc' })).toEqual({
      limit: 5,
      cursor: 'abc',
    });
  });
});
