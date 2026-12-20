import type { AccountDetail, AccountSummary, Transaction } from '@javel/accountant-utils';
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
const STAMP = { kind: 'EXPENSE', label: 'Stamps', amount: 7556, date: '2026-12-20' };

let app: FastifyInstance;

beforeEach(async () => {
  app = Fastify();
  await app.register(accountantRoutes, { repository: createInMemoryAccountant(), authenticate });
});

afterEach(async () => {
  await app.close();
});

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

const call = (method: Method, url: string, payload?: object, user = 'ada') =>
  app.inject({
    method,
    url,
    headers: user === '' ? {} : { 'x-user': user },
    ...(payload === undefined ? {} : { payload }),
  });

async function createAccount(payload: object = { name: 'Current' }) {
  const response = await call('POST', ACCOUNTS, payload);
  expect(response.statusCode).toBe(201);
  return response.json<AccountDetail>();
}

async function addTransaction(accountId: string, changes: object = {}) {
  const response = await call('POST', `${ACCOUNTS}/${accountId}/transactions`, {
    ...STAMP,
    ...changes,
  });
  expect(response.statusCode).toBe(201);
  return response.json<Transaction>();
}

/** The balance of the only account, as listed on a day. */
async function balanceOn(today: string) {
  const response = await call('GET', `${ACCOUNTS}?today=${today}`);
  return response.json<AccountSummary[]>()[0]?.balance;
}

describe('accountant routes', () => {
  it('create an account held by its user, empty unless told otherwise', async () => {
    const account = await createAccount({ name: '  Current  ' });
    const overdrawn = await createAccount({ name: 'Joint', initialBalance: -500 });

    expect(account).toMatchObject({
      name: 'Current',
      initialBalance: 0,
      holder: { id: 'ada' },
      transactions: [],
    });
    expect(overdrawn.initialBalance).toBe(-500);
  });

  it('list the accounts with their balance of the day, without what is to come', async () => {
    const { id } = await createAccount({ name: 'Current', initialBalance: 10_000 });
    await addTransaction(id);
    await addTransaction(id, { kind: 'INCOME', amount: 200_000, date: '2026-12-21' });

    expect(await balanceOn('2026-12-20')).toBe(2444);
    expect(await balanceOn('2026-12-21')).toBe(202_444);
  });

  it('give an account with its transactions, latest first', async () => {
    const { id } = await createAccount();
    await addTransaction(id, { label: 'Older', date: '2026-12-01' });
    await addTransaction(id, { label: 'Latest' });

    const account = (await call('GET', `${ACCOUNTS}/${id}`)).json<AccountDetail>();

    expect(account.transactions.map(({ label }) => label)).toEqual(['Latest', 'Older']);
    expect(account.transactions[0]).toMatchObject({ amount: 7556, currency: 'EUR' });
  });

  it('change and delete transactions and accounts', async () => {
    const { id } = await createAccount();
    const transaction = await addTransaction(id);
    const url = `${ACCOUNTS}/${id}/transactions/${transaction.id}`;

    const updated = await call('PUT', url, { ...STAMP, amount: 100 });
    expect(updated.json()).toEqual({ ...transaction, amount: 100 });

    const renamed = await call('PATCH', `${ACCOUNTS}/${id}`, { name: 'Joint', initialBalance: 5 });
    expect(renamed.json()).toMatchObject({ name: 'Joint', initialBalance: 5 });

    expect((await call('DELETE', url)).statusCode).toBe(204);
    expect((await call('DELETE', url)).json()).toEqual({ code: 'TRANSACTION_NOT_FOUND' });
    expect((await call('DELETE', `${ACCOUNTS}/${id}`)).statusCode).toBe(204);
    expect((await call('GET', `${ACCOUNTS}/${id}`)).statusCode).toBe(404);
  });

  it('transfer money between two accounts, as an expense and an income', async () => {
    const source = await createAccount({ name: 'Current' });
    const destination = await createAccount({ name: 'Savings' });
    const transfer = {
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 5000,
      date: '2026-12-20',
      expenseLabel: 'Transfer to Savings',
      incomeLabel: 'Transfer from Current',
    };
    const post = (changes: object = {}, user = 'ada') =>
      call('POST', '/api/accountant/transfers', { ...transfer, ...changes }, user);
    const transactionsOf = async ({ id }: AccountDetail) =>
      (await call('GET', `${ACCOUNTS}/${id}`)).json<AccountDetail>().transactions;

    expect((await post({ amount: 0 })).statusCode).toBe(400);
    expect((await post({ amount: -5000 })).statusCode).toBe(400);
    expect((await post({ destinationAccountId: source.id })).statusCode).toBe(400);
    expect((await post({}, 'grace')).statusCode).toBe(404);
    expect((await post({}, '')).statusCode).toBe(401);
    // Towards the account of someone else: nothing leaves the source.
    const foreign = (await call('POST', ACCOUNTS, { name: 'Hers' }, 'grace')).json<AccountDetail>();
    expect((await post({ destinationAccountId: foreign.id })).statusCode).toBe(404);
    expect(await transactionsOf(source)).toEqual([]);

    expect((await post()).statusCode).toBe(204);

    const common = { amount: 5000, date: '2026-12-20', currency: 'EUR' };
    expect(await transactionsOf(source)).toMatchObject([
      { ...common, kind: 'EXPENSE', label: 'Transfer to Savings' },
    ]);
    expect(await transactionsOf(destination)).toMatchObject([
      { ...common, kind: 'INCOME', label: 'Transfer from Current' },
    ]);
  });

  it('change and delete both sides of a transfer', async () => {
    const source = await createAccount({ name: 'Current' });
    const destination = await createAccount({ name: 'Savings' });
    const read = async ({ id }: AccountDetail) =>
      (await call('GET', `${ACCOUNTS}/${id}`)).json<AccountDetail>().transactions;
    const transfer = async () => {
      await call('POST', '/api/accountant/transfers', {
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        amount: 5000,
        date: '2026-12-20',
        expenseLabel: 'Transfer to Savings',
        incomeLabel: 'Transfer from Current',
      });
      const [expense] = await read(source);
      return `${ACCOUNTS}/${source.id}/transactions/${expense?.id}`;
    };
    const ordinary = await addTransaction(destination.id);
    const url = await transfer();

    const updated = await call('PUT', url, {
      kind: 'EXPENSE',
      label: 'Savings',
      amount: 100,
      date: '2026-12-21',
    });
    expect(updated.json()).toMatchObject({
      label: 'Savings',
      transferAccount: { id: destination.id, name: 'Savings' },
    });
    expect(await read(destination)).toMatchObject([
      {
        kind: 'INCOME',
        label: 'Transfer from Current',
        amount: 100,
        date: '2026-12-21',
        transferAccount: { id: source.id, name: 'Current' },
      },
      ordinary,
    ]);

    expect((await call('DELETE', url)).statusCode).toBe(204);
    expect(await read(source)).toEqual([]);
    expect(await read(destination)).toEqual([ordinary]);

    // The money did move: closing an account leaves the other side as an ordinary transaction.
    await transfer();
    await call('DELETE', `${ACCOUNTS}/${source.id}`);
    expect(await read(destination)).toMatchObject([
      { label: 'Transfer from Current', transferAccount: null },
      ordinary,
    ]);
  });

  it('refuse what makes no sense', async () => {
    const { id } = await createAccount();
    const refused = [
      { amount: 0 },
      { amount: -100 },
      { amount: 75.56 },
      { label: '   ' },
      { kind: 'GIFT' },
      { date: '2026-02-30' },
    ];

    for (const changes of refused) {
      const response = await call('POST', `${ACCOUNTS}/${id}/transactions`, {
        ...STAMP,
        ...changes,
      });
      expect(response.statusCode, JSON.stringify(changes)).toBe(400);
      expect(response.json()).toEqual({ code: 'INVALID_INPUT' });
    }
    expect((await call('POST', ACCOUNTS, { name: ' ' })).statusCode).toBe(400);
  });

  it('only serve the accounts of the signed-in user', async () => {
    const { id } = await createAccount();
    const transaction = await addTransaction(id);
    const account = `${ACCOUNTS}/${id}`;
    const requests: [Method, string, object?][] = [
      ['GET', account],
      ['PATCH', account, { name: 'Mine', initialBalance: 0 }],
      ['DELETE', account],
      ['POST', `${account}/transactions`, STAMP],
      ['PUT', `${account}/transactions/${transaction.id}`, STAMP],
      ['DELETE', `${account}/transactions/${transaction.id}`],
    ];

    for (const [method, url, payload] of requests) {
      expect((await call(method, url, payload, 'grace')).statusCode, `${method} ${url}`).toBe(404);
      expect((await call(method, url, payload, '')).statusCode, `${method} ${url}`).toBe(401);
    }
    const list = `${ACCOUNTS}?today=2026-12-20`;
    expect((await call('GET', list, undefined, 'grace')).json()).toEqual([]);
    expect((await call('GET', list, undefined, '')).json()).toEqual({ code: 'AUTH_REQUIRED' });
    expect((await call('GET', account)).json<AccountDetail>().transactions).toHaveLength(1);
  });
});
