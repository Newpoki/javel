import { findAdded } from './added-transaction.ts';
import type { Transaction } from './contract.ts';

const transaction = (id: string, changes: Partial<Transaction> = {}): Transaction => ({
  id,
  kind: 'EXPENSE',
  label: 'Transfer',
  amount: 5000,
  currency: 'EUR',
  date: '2026-12-20',
  transferAccount: null,
  recurrenceId: null,
  tags: [],
  createdBy: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  opening: false,
  debitedAt: null,
  cardPayment: null,
  ...changes,
});

describe('findAdded', () => {
  it('finds a transaction by its id', () => {
    expect(findAdded([transaction('a'), transaction('b')], { id: 'b' })?.id).toBe('b');
    expect(findAdded([transaction('a')], { id: 'b' })).toBeUndefined();
  });

  it('finds the last one created of those alike', () => {
    const match = { kind: 'EXPENSE', label: 'Transfer', amount: 5000, date: '2026-12-20' } as const;
    const added = transaction('new', { createdAt: '2026-12-20T10:00:00.000Z' });

    expect(findAdded([transaction('old'), added, transaction('older')], match)).toBe(added);
    expect(findAdded([{ ...added, amount: 1 }], match)).toBeUndefined();
  });

  it('finds the first shown of those a recurrence added together', () => {
    const shown = ['december', 'november'].map((id) => transaction(id, { recurrenceId: 'rent' }));

    expect(findAdded(shown, { recurrenceId: 'rent' })?.id).toBe('december');
  });
});
