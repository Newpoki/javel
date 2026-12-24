import type {
  AccountDetail,
  AccountSummary,
  TagSummary,
  Transaction,
} from '@javel/accountant-utils';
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
/** The tags of an account. */
const tagsOf = (accountId: string) => `${ACCOUNTS}/${accountId}/tags`;
const STAMP = { kind: 'EXPENSE', label: 'Stamps', amount: 7556, date: '2026-12-20', tags: [] };

let app: FastifyInstance;

beforeEach(async () => {
  app = Fastify();
  await app.register(accountantRoutes, {
    repository: createInMemoryAccountant(),
    authenticate,
    googleAccessToken: async () => null,
  });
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
    const funded = await createAccount({
      name: 'Savings',
      initialBalance: 10_000,
      openingLabel: 'Solde de départ',
      today: '2026-12-19',
    });
    const overdrawn = await createAccount({ name: 'Joint', initialBalance: -500 });

    expect(account).toMatchObject({ name: 'Current', holder: { id: 'ada' }, transactions: [] });
    expect(funded.transactions).toMatchObject([
      {
        kind: 'INCOME',
        label: 'Solde de départ',
        amount: 10_000,
        date: '2026-12-19',
        opening: true,
        tags: [],
        createdBy: { id: 'ada' },
      },
    ]);
    expect(funded.transactions[0]?.debitedAt).not.toBeNull();
    expect(overdrawn.transactions).toMatchObject([
      { kind: 'EXPENSE', label: 'Opening balance', amount: 500, opening: true },
    ]);
  });

  it('never change nor delete the opening transaction, nor the balance it gave', async () => {
    const account = await createAccount({ name: 'Current', initialBalance: 10_000 });
    const opening = `${ACCOUNTS}/${account.id}/transactions/${account.transactions[0]?.id ?? ''}`;

    expect((await call('PUT', opening, STAMP)).json()).toEqual({ code: 'TRANSACTION_NOT_FOUND' });
    expect((await call('DELETE', opening)).json()).toEqual({ code: 'TRANSACTION_NOT_FOUND' });
    const renamed = await call('PATCH', `${ACCOUNTS}/${account.id}`, {
      name: 'Joint',
      initialBalance: 5,
    });
    expect(renamed.json<AccountDetail>().transactions).toEqual(account.transactions);
  });

  it('list the accounts with their balance at the end of the month, to come included', async () => {
    const { id } = await createAccount({
      name: 'Current',
      initialBalance: 10_000,
      today: '2026-12-01',
    });
    await addTransaction(id);
    await addTransaction(id, { kind: 'INCOME', amount: 200_000, date: '2026-12-31' });
    await addTransaction(id, { kind: 'INCOME', amount: 50_000, date: '2027-01-01' });

    expect(await balanceOn('2026-11-30')).toBe(0);
    expect(await balanceOn('2026-12-20')).toBe(202_444);
    expect(await balanceOn('2027-01-01')).toBe(252_444);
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

    const renamed = await call('PATCH', `${ACCOUNTS}/${id}`, { name: 'Joint' });
    expect(renamed.json()).toMatchObject({ name: 'Joint' });

    expect((await call('DELETE', url)).statusCode).toBe(204);
    expect((await call('DELETE', url)).json()).toEqual({ code: 'TRANSACTION_NOT_FOUND' });
    expect((await call('DELETE', `${ACCOUNTS}/${id}`)).statusCode).toBe(204);
    expect((await call('GET', `${ACCOUNTS}/${id}`)).statusCode).toBe(404);
  });

  it('keep when a transaction was debited, until it is told not to be', async () => {
    const { id } = await createAccount();
    const debitedAt = '2026-12-22T09:30:00.000Z';
    const waiting = await addTransaction(id);
    const debited = await addTransaction(id, { debitedAt });
    const url = `${ACCOUNTS}/${id}/transactions/${debited.id}`;
    const update = async (changes: object) =>
      (await call('PUT', url, { ...STAMP, ...changes })).json<Transaction>().debitedAt;

    expect(waiting.debitedAt).toBeNull();
    expect(debited.debitedAt).toBe(debitedAt);
    // Left out, it stays.
    expect(await update({ amount: 100 })).toBe(debitedAt);
    expect(await update({ debitedAt: null })).toBeNull();
    expect(await update({ debitedAt })).toBe(debitedAt);
    expect((await call('PUT', url, { ...STAMP, debitedAt: true })).statusCode).toBe(400);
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
      tags: [],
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

    // Transfers are immediate: they are debited unless told otherwise.
    const [expense] = await transactionsOf(source);
    const [income] = await transactionsOf(destination);
    expect(expense?.debitedAt).toEqual(expect.any(String));
    expect(income?.debitedAt).toBe(expense?.debitedAt);

    expect((await post({ debitedAt: null })).statusCode).toBe(204);
    expect((await transactionsOf(source))[0]).toMatchObject({ debitedAt: null });
    expect((await transactionsOf(destination))[0]).toMatchObject({ debitedAt: null });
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
        tags: [{ name: 'Savings', color: 'GREEN' }],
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
      debitedAt: null,
      tags: [{ name: 'Holidays', color: 'BLUE' }],
    });
    expect(updated.json()).toMatchObject({
      label: 'Savings',
      tags: [{ name: 'Holidays', color: 'BLUE' }],
      transferAccount: { id: destination.id, name: 'Savings' },
    });
    expect(await read(destination)).toMatchObject([
      {
        kind: 'INCOME',
        label: 'Transfer from Current',
        amount: 100,
        date: '2026-12-21',
        debitedAt: null,
        transferAccount: { id: source.id, name: 'Current' },
        tags: [{ name: 'Holidays', color: 'BLUE' }],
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

  it('create the new tags of a transaction with it, and reuse the others', async () => {
    const { id } = await createAccount();
    const tags = async () => (await call('GET', tagsOf(id))).json<TagSummary[]>();

    const first = await addTransaction(id, { tags: [{ name: ' Post ', color: 'RED' }] });
    expect(first.tags).toMatchObject([{ name: 'Post', color: 'RED' }]);
    const [post] = first.tags;

    const second = await addTransaction(id, {
      tags: [
        { name: 'Work', color: 'BLUE' },
        { id: post?.id },
        // The same tag again, and one deleted meanwhile.
        { name: 'post', color: 'PINK' },
        { id: 'gone' },
      ],
    });
    expect(second.tags).toMatchObject([post ?? {}, { name: 'Work', color: 'BLUE' }]);
    expect(await tags()).toMatchObject([
      { name: 'Post', color: 'RED', transactionCount: 2 },
      { name: 'Work', transactionCount: 1 },
    ]);

    await call('PUT', `${ACCOUNTS}/${id}/transactions/${second.id}`, { ...STAMP, tags: [] });
    expect((await tags()).map(({ transactionCount }) => transactionCount)).toEqual([1, 0]);
    expect(
      (
        await call('POST', `${ACCOUNTS}/${id}/transactions`, {
          ...STAMP,
          amount: 0,
          tags: [{ name: 'Never', color: 'RED' }],
        })
      ).statusCode,
    ).toBe(400);
    expect(await tags()).toHaveLength(2);
  });

  it('create, change and delete the tags of an account, taken off its transactions', async () => {
    const source = await createAccount({ name: 'Current' });
    const destination = await createAccount({ name: 'Savings' });
    const created = await call('POST', tagsOf(source.id), { name: 'Post', color: 'RED' });
    expect(created.statusCode).toBe(201);
    const tag = created.json<TagSummary>();
    expect(tag).toMatchObject({ name: 'Post', color: 'RED', transactionCount: 0 });
    const taken = await call('POST', tagsOf(source.id), { name: 'POST', color: 'BLUE' });
    expect(taken.statusCode).toBe(409);
    expect(taken.json()).toEqual({ code: 'TAG_NAME_TAKEN' });
    // Another account has tags of its own.
    expect(
      (await call('POST', tagsOf(destination.id), { name: 'post', color: 'BLUE' })).statusCode,
    ).toBe(201);

    const named = (length: number) =>
      call('POST', tagsOf(source.id), { name: 'x'.repeat(length), color: 'RED' });
    expect((await named(20)).statusCode).toBe(201);
    expect((await named(21)).statusCode).toBe(400);
    for (const color of ['#3b82f', 'blue', '#3B82F6', 'url(x)']) {
      expect(
        (await call('POST', tagsOf(source.id), { name: 'Other', color })).statusCode,
        color,
      ).toBe(400);
    }

    await addTransaction(source.id, { tags: [{ id: tag.id }] });
    await call('POST', '/api/accountant/transfers', {
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 5000,
      date: '2026-12-20',
      expenseLabel: 'Out',
      incomeLabel: 'In',
      tags: [{ id: tag.id }, { name: 'Trip', color: 'TEAL' }],
    });
    // Each side has the tags of its own account, with the same names, created when missing.
    expect((await call('GET', tagsOf(source.id))).json()).toMatchObject([
      { name: 'Post', color: 'RED', transactionCount: 2 },
      { name: 'Trip', transactionCount: 1 },
      { name: 'x'.repeat(20), transactionCount: 0 },
    ]);
    expect((await call('GET', tagsOf(destination.id))).json()).toMatchObject([
      { name: 'post', color: 'BLUE', transactionCount: 1 },
      { name: 'Trip', color: 'TEAL', transactionCount: 1 },
    ]);

    const url = `${tagsOf(source.id)}/${tag.id}`;
    const renamed = { name: 'post', color: '#3b82f6' };
    expect((await call('PUT', url, renamed)).json()).toMatchObject(renamed);
    expect((await call('PUT', url, { name: 'trip', color: 'TEAL' })).statusCode).toBe(409);
    // A tag is only reached through its account.
    expect((await call('PUT', `${tagsOf(destination.id)}/${tag.id}`, renamed)).statusCode).toBe(
      404,
    );

    for (const [method, payload] of [['PUT', renamed], ['DELETE']] as const) {
      expect((await call(method, url, payload, 'grace')).statusCode).toBe(404);
      expect((await call(method, url, payload, '')).statusCode).toBe(401);
    }
    expect((await call('GET', tagsOf(source.id), undefined, 'grace')).statusCode).toBe(404);
    expect((await call('POST', tagsOf(source.id), renamed, 'grace')).statusCode).toBe(404);

    expect((await call('DELETE', url)).statusCode).toBe(204);
    const tagsIn = async (accountId: string) =>
      (await call('GET', `${ACCOUNTS}/${accountId}`))
        .json<AccountDetail>()
        .transactions.flatMap(({ tags }) => tags.map(({ name }) => name));
    expect(await tagsIn(source.id)).toEqual(['Trip']);
    expect(await tagsIn(destination.id)).toEqual(['post', 'Trip']);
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
      ['PATCH', account, { name: 'Mine' }],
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
