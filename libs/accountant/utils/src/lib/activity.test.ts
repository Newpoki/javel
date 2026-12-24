import {
  groupActivity,
  recurrenceChanges,
  transactionChanges,
  type ActivityEntry,
  type TransactionState,
} from './activity.ts';

const ada = { id: 'ada', name: 'Ada Lovelace', image: null };
const grace = { id: 'grace', name: 'Grace Hopper', image: null };

const entry = (id: string, createdAt: string, actor: ActivityEntry['actor']): ActivityEntry => ({
  id,
  actor,
  createdAt,
  change: { kind: 'ACCOUNT_CREATED', name: 'Joint' },
});

/** A moment of a day where the tests run. */
const at = (day: string, time: string) => new Date(`${day}T${time}`).toISOString();

describe('groupActivity', () => {
  it('groups by day, then by person in the order they first come', () => {
    const entries = [
      entry('5', at('2026-12-20', '18:00'), grace),
      entry('4', at('2026-12-20', '12:00'), ada),
      entry('3', at('2026-12-20', '09:00'), grace),
      entry('2', at('2026-12-19', '23:59'), null),
      entry('1', at('2026-12-19', '08:00'), ada),
    ];

    expect(
      groupActivity(entries).map(({ day, people }) => ({
        day,
        people: people.map(({ key, entries: own }) => [key, own.map(({ id }) => id)]),
      })),
    ).toEqual([
      {
        day: '2026-12-20',
        people: [
          ['grace', ['5', '3']],
          ['ada', ['4']],
        ],
      },
      {
        day: '2026-12-19',
        people: [
          ['', ['2']],
          ['ada', ['1']],
        ],
      },
    ]);
  });

  it('keeps a day together when it goes over two pages', () => {
    const first = [entry('2', at('2026-12-20', '18:00'), ada)];
    const second = [entry('1', at('2026-12-20', '08:00'), ada)];

    expect(groupActivity([...first, ...second])).toHaveLength(1);
  });
});

describe('transactionChanges', () => {
  const before: TransactionState = {
    kind: 'EXPENSE',
    label: 'Netflix',
    amount: 1399,
    date: '2026-12-05',
    debitedAt: null,
    tags: ['Amis', 'Loisirs'],
  };

  it('tells the values that changed, and the tags added or removed', () => {
    expect(
      transactionChanges(before, { ...before, amount: 1599, tags: ['Loisirs', 'Maison'] }),
    ).toEqual({
      amount: { from: 1399, to: 1599 },
      tagsAdded: ['Maison'],
      tagsRemoved: ['Amis'],
    });
  });

  it('tells when it is debited', () => {
    const debitedAt = '2026-12-08T09:30:00.000Z';

    expect(transactionChanges(before, { ...before, debitedAt })).toEqual({
      debitedAt: { from: null, to: debitedAt },
      tagsAdded: [],
      tagsRemoved: [],
    });
  });

  it('is null when nothing changed', () => {
    expect(transactionChanges(before, { ...before, tags: ['Loisirs', 'Amis'] })).toBeNull();
  });
});

describe('recurrenceChanges', () => {
  it('tells when a recurrence ends', () => {
    const before = {
      label: 'Loyer',
      incomeLabel: null,
      amount: 89_000,
      day: 5,
      lastMonth: null,
      tags: [],
    };

    expect(recurrenceChanges(before, { ...before, lastMonth: '2027-06' })).toEqual({
      lastMonth: { from: null, to: '2027-06' },
      tagsAdded: [],
      tagsRemoved: [],
    });
    expect(recurrenceChanges(before, before)).toBeNull();
  });

  it('tells when the labels of a transfer change', () => {
    const before = {
      label: 'Virement vers Livret A',
      incomeLabel: 'Virement depuis Compte courant',
      amount: 20_000,
      day: 2,
      lastMonth: null,
      tags: [],
    };

    expect(recurrenceChanges(before, { ...before, incomeLabel: 'Épargne' })).toEqual({
      incomeLabel: { from: 'Virement depuis Compte courant', to: 'Épargne' },
      tagsAdded: [],
      tagsRemoved: [],
    });
  });
});
