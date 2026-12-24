import type { AccountDetail, Recurrence, Transaction } from '@javel/accountant-utils';
import { createInMemoryAccountant } from '@javel/accountant-utils/testing';
import type { Authenticate } from '@javel/auth-api';
import Fastify, { type FastifyInstance } from 'fastify';

import { accountantRoutes } from './accountant-routes.ts';

/** Tests sign requests in with an `x-user` header. */
const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  return typeof user === 'string' ? { id: user, email: null, isAdmin: false } : null;
};

const ACCOUNTS = '/api/accountant/accounts';
const RECURRENCES = '/api/accountant/recurrences';
const TODAY = '2026-12-20';

let app: FastifyInstance;
let now: Date;

beforeEach(async () => {
  now = new Date(`${TODAY}T12:00:00Z`);
  app = Fastify();
  await app.register(accountantRoutes, {
    repository: createInMemoryAccountant(),
    authenticate,
    googleAccessToken: async () => null,
    now: () => now,
  });
});

afterEach(async () => {
  await app.close();
});

const call = (
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  payload?: object,
  user = 'ada',
) =>
  app.inject({
    method,
    url,
    headers: { 'x-user': user },
    ...(payload === undefined ? {} : { payload }),
  });

async function createAccount(name: string, user = 'ada') {
  const response = await call('POST', ACCOUNTS, { name }, user);
  return response.json<AccountDetail>();
}

async function transactionsOf(accountId: string): Promise<Transaction[]> {
  return (await call('GET', `${ACCOUNTS}/${accountId}`)).json<AccountDetail>().transactions;
}

const datesOf = async (accountId: string) =>
  (await transactionsOf(accountId)).map(({ date, amount }) => `${date} ${amount}`);

const NETFLIX = {
  kind: 'EXPENSE',
  label: 'Netflix',
  amount: 1399,
  firstDate: '2026-10-31',
  lastMonth: null,
  tags: [{ name: 'Subscriptions', color: 'RED' }],
};

async function createRecurrence(accountId: string, payload: object = NETFLIX) {
  const response = await call('POST', `${ACCOUNTS}/${accountId}/recurrences`, payload);
  expect(response.statusCode).toBe(201);
  return response.json<Recurrence>();
}

const update = (recurrence: Recurrence, changes: object = {}) =>
  call('PUT', `${RECURRENCES}/${recurrence.id}`, {
    label: recurrence.label,
    amount: recurrence.amount,
    day: recurrence.day,
    lastMonth: recurrence.lastMonth,
    tags: recurrence.tags.map(({ id }) => ({ id })),
    today: TODAY,
    ...changes,
  });

describe('recurrences', () => {
  it('add a transaction every month, from the first up to the current one', async () => {
    const account = await createAccount('Current');

    const recurrence = await createRecurrence(account.id);

    expect(recurrence).toMatchObject({
      kind: 'EXPENSE',
      account: { id: account.id, name: 'Current' },
      destination: null,
      label: 'Netflix',
      amount: 1399,
      day: 31,
      firstMonth: '2026-10',
      lastMonth: null,
      tags: [{ name: 'Subscriptions', color: 'RED' }],
    });
    const transactions = await transactionsOf(account.id);
    // The last day of shorter months; the one of December is still to come.
    expect(transactions.map(({ date }) => date)).toEqual([
      '2026-12-31',
      '2026-11-30',
      '2026-10-31',
    ]);
    expect(transactions[0]).toMatchObject({
      kind: 'EXPENSE',
      label: 'Netflix',
      amount: 1399,
      recurrenceId: recurrence.id,
      tags: [{ name: 'Subscriptions' }],
    });
    expect((await call('GET', `${ACCOUNTS}/${account.id}/recurrences`)).json()).toEqual([
      recurrence,
    ]);
  });

  it('add those of the months that went by, once', async () => {
    const account = await createAccount('Current');
    await createRecurrence(account.id, { ...NETFLIX, firstDate: '2026-12-05' });

    now = new Date('2027-02-01T09:00:00Z');
    await Promise.all([transactionsOf(account.id), transactionsOf(account.id)]);

    expect(await datesOf(account.id)).toEqual([
      '2027-02-05 1399',
      '2027-01-05 1399',
      '2026-12-05 1399',
    ]);
  });

  it('add those of a month as soon as it starts somewhere on Earth', async () => {
    const account = await createAccount('Current');
    await createRecurrence(account.id, { ...NETFLIX, firstDate: '2026-12-05' });

    now = new Date('2026-12-31T10:00:00Z');

    expect(await datesOf(account.id)).toEqual(['2027-01-05 1399', '2026-12-05 1399']);
  });

  it('never add again the transaction of a month that was deleted', async () => {
    const account = await createAccount('Current');
    await createRecurrence(account.id);
    const [december] = await transactionsOf(account.id);

    expect(
      (await call('DELETE', `${ACCOUNTS}/${account.id}/transactions/${december?.id}`)).statusCode,
    ).toBe(204);
    now = new Date('2027-01-10T12:00:00Z');

    expect(await datesOf(account.id)).toEqual([
      '2027-01-31 1399',
      '2026-11-30 1399',
      '2026-10-31 1399',
    ]);
  });

  it('start in a later month without a transaction until then', async () => {
    const account = await createAccount('Current');
    await createRecurrence(account.id, { ...NETFLIX, firstDate: '2027-03-01' });

    expect(await transactionsOf(account.id)).toEqual([]);
    expect((await call('GET', `${ACCOUNTS}/${account.id}/recurrences`)).json()).toHaveLength(1);
  });

  it('are debited in their first month only, even a later one', async () => {
    const { id } = await createAccount('Current');
    const debitedAt = '2026-12-20T09:30:00.000Z';
    await createRecurrence(id, {
      kind: 'EXPENSE',
      label: 'Rent',
      amount: 89_000,
      firstDate: '2027-01-05',
      lastMonth: null,
      debitedAt,
      tags: [],
    });

    now = new Date('2027-02-10T12:00:00Z');

    expect(await transactionsOf(id)).toMatchObject([
      { date: '2027-02-05', debitedAt: null },
      { date: '2027-01-05', debitedAt },
    ]);
  });

  it('are debited every month for transfers, unless told otherwise', async () => {
    const current = await createAccount('Current');
    const savings = await createAccount('Savings');
    const transfer = {
      kind: 'TRANSFER',
      destinationAccountId: savings.id,
      expenseLabel: 'Transfer to Savings',
      incomeLabel: 'Transfer from Current',
      amount: 20_000,
      firstDate: '2026-11-02',
      lastMonth: null,
      tags: [],
    };
    await createRecurrence(current.id, transfer);
    for (const { id } of [current, savings]) {
      // oxlint-disable-next-line no-await-in-loop -- one account after the other.
      const debited = (await transactionsOf(id)).map(({ debitedAt }) => debitedAt !== null);
      expect(debited).toEqual([true, true]);
    }

    await createRecurrence(current.id, { ...transfer, amount: 100, debitedAt: null });
    const waiting = (await transactionsOf(savings.id)).filter(({ amount }) => amount === 100);
    expect(waiting.map(({ debitedAt }) => debitedAt)).toEqual([null, null]);
  });

  it('add incomes', async () => {
    const account = await createAccount('Current');
    await createRecurrence(account.id, {
      ...NETFLIX,
      kind: 'INCOME',
      label: 'Salary',
      amount: 365_271,
      firstDate: '2026-12-01',
    });

    expect(await transactionsOf(account.id)).toMatchObject([
      { kind: 'INCOME', label: 'Salary', amount: 365_271, date: '2026-12-01' },
    ]);
  });

  it('add both sides of transfers, deleted together for a month', async () => {
    const current = await createAccount('Current');
    const savings = await createAccount('Savings');
    const recurrence = await createRecurrence(current.id, {
      kind: 'TRANSFER',
      destinationAccountId: savings.id,
      expenseLabel: 'Transfer to Savings',
      incomeLabel: 'Transfer from Current',
      amount: 20_000,
      firstDate: '2026-11-02',
      lastMonth: null,
      tags: [{ name: 'Savings', color: 'GREEN' }],
    });

    expect(recurrence).toMatchObject({
      kind: 'TRANSFER',
      account: { id: current.id, name: 'Current' },
      destination: { id: savings.id, name: 'Savings' },
      label: 'Transfer to Savings',
    });
    expect(await transactionsOf(current.id)).toMatchObject([
      {
        kind: 'EXPENSE',
        label: 'Transfer to Savings',
        date: '2026-12-02',
        recurrenceId: recurrence.id,
        transferAccount: { id: savings.id },
      },
      { kind: 'EXPENSE', date: '2026-11-02', transferAccount: { id: savings.id } },
    ]);
    expect(await transactionsOf(savings.id)).toMatchObject([
      {
        kind: 'INCOME',
        label: 'Transfer from Current',
        date: '2026-12-02',
        recurrenceId: recurrence.id,
        transferAccount: { id: current.id },
      },
      { kind: 'INCOME', date: '2026-11-02' },
    ]);
    expect((await call('GET', `${ACCOUNTS}/${savings.id}/recurrences`)).json()).toEqual([
      recurrence,
    ]);
    // Each side has the tag of its own account, of the same name.
    const [expense] = await transactionsOf(current.id);
    const [income] = await transactionsOf(savings.id);
    expect(expense?.tags).toMatchObject([{ name: 'Savings', color: 'GREEN' }]);
    expect(income?.tags).toMatchObject([{ name: 'Savings', color: 'GREEN' }]);
    expect(income?.tags[0]?.id).not.toBe(expense?.tags[0]?.id);

    const [november] = (await transactionsOf(savings.id)).slice(1);
    await call('DELETE', `${ACCOUNTS}/${savings.id}/transactions/${november?.id}`);
    now = new Date('2027-01-05T12:00:00Z');

    expect(await datesOf(current.id)).toEqual(['2027-01-02 20000', '2026-12-02 20000']);
    expect(await datesOf(savings.id)).toEqual(['2027-01-02 20000', '2026-12-02 20000']);
  });

  it('change their transactions to come, and never the past ones', async () => {
    const account = await createAccount('Current');
    const recurrence = await createRecurrence(account.id, { ...NETFLIX, firstDate: '2026-11-22' });

    const response = await update(recurrence, {
      label: 'Netflix Premium',
      amount: 1999,
      day: 28,
      tags: [{ name: 'Leisure', color: 'BLUE' }],
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      label: 'Netflix Premium',
      amount: 1999,
      day: 28,
      tags: [{ name: 'Leisure' }],
    });
    expect(await transactionsOf(account.id)).toMatchObject([
      { label: 'Netflix Premium', amount: 1999, date: '2026-12-28', tags: [{ name: 'Leisure' }] },
      { label: 'Netflix', amount: 1399, date: '2026-11-22', tags: [{ name: 'Subscriptions' }] },
    ]);
    now = new Date('2027-01-10T12:00:00Z');
    expect((await transactionsOf(account.id))[0]).toMatchObject({
      label: 'Netflix Premium',
      amount: 1999,
      date: '2027-01-28',
    });
  });

  it('change the labels of both sides of a transfer to come', async () => {
    const current = await createAccount('Current');
    const savings = await createAccount('Savings');
    const recurrence = await createRecurrence(current.id, {
      kind: 'TRANSFER',
      destinationAccountId: savings.id,
      expenseLabel: 'Transfer to Savings',
      incomeLabel: 'Transfer from Current',
      amount: 20_000,
      firstDate: '2026-11-28',
      lastMonth: null,
      tags: [],
    });
    expect(recurrence).toMatchObject({ incomeLabel: 'Transfer from Current' });

    const response = await update(recurrence, {
      label: 'Savings of the month',
      incomeLabel: 'From the current account',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      label: 'Savings of the month',
      incomeLabel: 'From the current account',
    });
    expect(await transactionsOf(current.id)).toMatchObject([
      { label: 'Savings of the month', date: '2026-12-28' },
      { label: 'Transfer to Savings', date: '2026-11-28' },
    ]);
    expect(await transactionsOf(savings.id)).toMatchObject([
      { label: 'From the current account', date: '2026-12-28' },
      { label: 'Transfer from Current', date: '2026-11-28' },
    ]);
    // Left out, it stays.
    await update(response.json<Recurrence>(), { amount: 25_000 });
    now = new Date('2027-01-05T12:00:00Z');
    expect((await transactionsOf(savings.id))[0]).toMatchObject({
      label: 'From the current account',
      amount: 25_000,
      date: '2027-01-28',
    });
  });

  it('keep the day of the transaction to come when the new one is already past', async () => {
    const account = await createAccount('Current');
    const recurrence = await createRecurrence(account.id, { ...NETFLIX, firstDate: '2026-12-22' });

    await update(recurrence, { day: 10 });

    expect(await datesOf(account.id)).toEqual(['2026-12-22 1399']);
  });

  it('end with their last month, which can move later', async () => {
    const account = await createAccount('Current');
    const recurrence = await createRecurrence(account.id);

    expect((await update(recurrence, { lastMonth: '2026-09' })).statusCode).toBe(400);
    expect((await update(recurrence, { lastMonth: '2026-11' })).statusCode).toBe(200);
    expect(await datesOf(account.id)).toEqual(['2026-11-30 1399', '2026-10-31 1399']);

    now = new Date('2027-01-10T12:00:00Z');
    expect(await datesOf(account.id)).toHaveLength(2);

    await update(recurrence, { lastMonth: null });
    expect(await datesOf(account.id)).toEqual([
      '2027-01-31 1399',
      '2026-12-31 1399',
      '2026-11-30 1399',
      '2026-10-31 1399',
    ]);
  });

  it('stop, deleting their transactions to come only', async () => {
    const account = await createAccount('Current');
    const recurrence = await createRecurrence(account.id);

    const response = await call('DELETE', `${RECURRENCES}/${recurrence.id}?today=${TODAY}`);

    expect(response.statusCode).toBe(204);
    expect(await transactionsOf(account.id)).toMatchObject([
      { date: '2026-11-30', recurrenceId: null },
      { date: '2026-10-31', recurrenceId: null },
    ]);
    expect((await call('GET', `${ACCOUNTS}/${account.id}/recurrences`)).json()).toEqual([]);
    now = new Date('2027-01-10T12:00:00Z');
    expect(await transactionsOf(account.id)).toHaveLength(2);
  });

  it('go with the account that a transfer goes to', async () => {
    const current = await createAccount('Current');
    const savings = await createAccount('Savings');
    await createRecurrence(current.id, {
      kind: 'TRANSFER',
      destinationAccountId: savings.id,
      expenseLabel: 'Transfer to Savings',
      incomeLabel: 'Transfer from Current',
      amount: 20_000,
      firstDate: '2026-12-02',
      lastMonth: null,
      tags: [],
    });

    await call('DELETE', `${ACCOUNTS}/${savings.id}`);

    expect((await call('GET', `${ACCOUNTS}/${current.id}/recurrences`)).json()).toEqual([]);
    expect(await transactionsOf(current.id)).toMatchObject([
      { date: '2026-12-02', recurrenceId: null, transferAccount: null },
    ]);
  });

  it('are refused for a transfer to the same account, or to that of another user', async () => {
    const account = await createAccount('Current');
    const theirs = await createAccount('Theirs', 'grace');
    const transfer = (destinationAccountId: string) =>
      call('POST', `${ACCOUNTS}/${account.id}/recurrences`, {
        kind: 'TRANSFER',
        destinationAccountId,
        expenseLabel: 'Out',
        incomeLabel: 'In',
        amount: 100,
        firstDate: TODAY,
        lastMonth: null,
        tags: [],
      });

    expect((await transfer(account.id)).statusCode).toBe(400);
    expect((await transfer(theirs.id)).statusCode).toBe(404);
    expect(
      (
        await call('POST', `${ACCOUNTS}/${account.id}/recurrences`, {
          ...NETFLIX,
          lastMonth: '2026-09',
        })
      ).statusCode,
    ).toBe(400);
  });

  it('are those of their holder only', async () => {
    const account = await createAccount('Current');
    const recurrence = await createRecurrence(account.id);

    expect(
      (await call('GET', `${ACCOUNTS}/${account.id}/recurrences`, undefined, 'grace')).statusCode,
    ).toBe(404);
    expect(
      (await call('POST', `${ACCOUNTS}/${account.id}/recurrences`, NETFLIX, 'grace')).statusCode,
    ).toBe(404);
    expect(
      (
        await call(
          'PUT',
          `${RECURRENCES}/${recurrence.id}`,
          { label: 'Mine', amount: 1, day: 1, lastMonth: null, tags: [], today: TODAY },
          'grace',
        )
      ).statusCode,
    ).toBe(404);
    expect(
      (await call('DELETE', `${RECURRENCES}/${recurrence.id}?today=${TODAY}`, undefined, 'grace'))
        .statusCode,
    ).toBe(404);
    expect(await transactionsOf(account.id)).toHaveLength(3);
  });
});
