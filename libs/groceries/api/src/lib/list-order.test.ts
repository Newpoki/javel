import { listsAfter, orderLists, placeLists } from './list-order.ts';

const list = (id: string, day: number, position: number | null = null) => ({
  id,
  createdAt: new Date(Date.UTC(2026, 11, day)),
  position,
});
const idsOf = (lists: readonly { id: string }[]) => lists.map(({ id }) => id);

describe('the order of the lists', () => {
  const ordered = orderLists([list('b', 2, 1), list('old', 3), list('a', 1, 0), list('new', 4)]);

  it('puts those never placed first, newest first', () => {
    expect(idsOf(ordered)).toEqual(['new', 'old', 'a', 'b']);
  });

  it('goes on after a list, even once deleted', () => {
    expect(idsOf(listsAfter(ordered, { date: new Date(), id: 'a' }))).toEqual(['b']);
    const gone = { date: new Date(Date.UTC(2026, 11, 3, 12)), id: 'gone' };
    expect(idsOf(listsAfter(ordered, gone))).toEqual(['old', 'a', 'b']);
  });

  it('keeps first a list that came meanwhile, and last those not loaded', () => {
    expect(placeLists(ordered, ['a', 'missing', 'old'])).toEqual(['a', 'old', 'b']);
  });
});
