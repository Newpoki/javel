import type { Tag, TransactionKind } from './contract.ts';
import { expensesByTag } from './tag-expenses.ts';

const PERIOD = { from: '2026-12-01', to: '2026-12-31' };
const food: Tag = { id: 'food', name: 'Courses', color: 'GREEN' };
const home: Tag = { id: 'home', name: 'Maison', color: 'BLUE' };
const trips: Tag = { id: 'trips', name: 'Vacances', color: 'YELLOW' };
const TAGS = [food, home, trips];
const entry = (kind: TransactionKind, amount: number, date: string, ...tags: Tag[]) => ({
  kind,
  amount,
  date,
  tags,
});

describe('expensesByTag', () => {
  const transactions = [
    entry('EXPENSE', 1000, '2026-12-02', food),
    entry('EXPENSE', 3000, '2026-12-28', home),
    entry('EXPENSE', 500, '2026-12-10', food, home),
    entry('EXPENSE', 700, '2026-12-11'),
    entry('INCOME', 9000, '2026-12-05', food),
    entry('EXPENSE', 8000, '2026-11-30', trips),
  ];

  it('adds up what has no tag, then every tag spent with over the period, the most first', () => {
    expect(expensesByTag(transactions, PERIOD, TAGS, [])).toEqual([
      { tag: null, total: 700 },
      { tag: home, total: 3500 },
      { tag: food, total: 1500 },
    ]);
  });

  it('only adds up the tags chosen, even those nothing was spent with', () => {
    expect(expensesByTag(transactions, PERIOD, TAGS, ['trips', 'food'])).toEqual([
      { tag: food, total: 1500 },
      { tag: trips, total: 0 },
    ]);
  });

  it('has nothing to show when nothing was spent', () => {
    expect(expensesByTag([], PERIOD, TAGS, [])).toEqual([]);
  });
});
