import type {
  AccountDetail,
  ActivityEntry,
  ActivityPage,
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
  return typeof user === 'string'
    ? { id: user, email: `${user}@example.com`, isAdmin: false }
    : null;
};

const PEOPLE = ['ada', 'grace', 'alan', 'linus'].map((id) => ({
  id,
  name: id,
  image: null,
  email: `${id}@example.com`,
}));

const ACCOUNTS = '/api/accountant/accounts';
const STAMP = { kind: 'EXPENSE', label: 'Stamps', amount: 7556, date: '2026-12-20', tags: [] };

let app: FastifyInstance;

beforeEach(async () => {
  app = Fastify();
  await app.register(accountantRoutes, {
    repository: createInMemoryAccountant({ people: PEOPLE }),
    authenticate,
    googleAccessToken: async () => null,
    now: () => new Date('2026-12-20T12:00:00Z'),
  });
});

afterEach(async () => {
  await app.close();
});

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

async function send(method: Method, url: string, payload?: object, user = 'ada') {
  const response = await app.inject({
    method,
    url,
    headers: { 'x-user': user },
    ...(payload === undefined ? {} : { payload }),
  });
  expect(response.statusCode).toBeLessThan(300);
  return response;
}

async function call<T>(method: Method, url: string, payload?: object, user = 'ada') {
  return (await send(method, url, payload, user)).json<T>();
}

const history = (accountId: string, user = 'ada', query = '') =>
  app.inject({
    method: 'GET',
    url: `${ACCOUNTS}/${accountId}/activity${query}`,
    headers: { 'x-user': user },
  });

/** The entries of an account, oldest first: who did what. */
async function entriesOf(accountId: string, user = 'ada') {
  return (await history(accountId, user)).json<ActivityPage>().items.toReversed();
}

const summary = ({ actor, change }: ActivityEntry) => [actor?.id, change.kind];

const labels = (page: ActivityPage) =>
  page.items.map(({ change }) => ('transaction' in change ? change.transaction.label : null));

describe('activity routes', () => {
  it('tell what each member did to an account, latest first', async () => {
    const { id } = await call<AccountDetail>('POST', ACCOUNTS, { name: 'Joint' });
    await send('POST', `${ACCOUNTS}/${id}/shares`, { emails: ['grace@example.com'] });
    await send('PATCH', `${ACCOUNTS}/${id}`, { name: 'Ours', initialBalance: 0 }, 'grace');
    const stamps = await call<Transaction>(
      'POST',
      `${ACCOUNTS}/${id}/transactions`,
      STAMP,
      'grace',
    );
    const tag = await call<TagSummary>('POST', `${ACCOUNTS}/${id}/tags`, {
      name: 'Post',
      color: 'RED',
    });
    await send('PUT', `${ACCOUNTS}/${id}/transactions/${stamps.id}`, {
      ...STAMP,
      amount: 100,
      tags: [{ id: tag.id }],
    });
    await send('PUT', `${ACCOUNTS}/${id}/tags/${tag.id}`, { name: 'Mail', color: 'RED' });
    await send('DELETE', `${ACCOUNTS}/${id}/transactions/${stamps.id}`, undefined, 'grace');
    await send('DELETE', `${ACCOUNTS}/${id}/tags/${tag.id}`);
    await send('DELETE', `${ACCOUNTS}/${id}/membership`, undefined, 'grace');

    const entries = await entriesOf(id);
    expect(entries.map(summary)).toEqual([
      ['ada', 'ACCOUNT_CREATED'],
      ['ada', 'MEMBER_INVITED'],
      ['grace', 'ACCOUNT_CHANGED'],
      ['grace', 'TRANSACTION_ADDED'],
      ['ada', 'TAG_CREATED'],
      ['ada', 'TRANSACTION_CHANGED'],
      ['ada', 'TAG_CHANGED'],
      ['grace', 'TRANSACTION_DELETED'],
      ['ada', 'TAG_DELETED'],
      ['grace', 'MEMBER_LEFT'],
    ]);
    expect(entries[2]?.change).toEqual({
      kind: 'ACCOUNT_CHANGED',
      name: { from: 'Joint', to: 'Ours' },
    });
    expect(entries[5]?.change).toEqual({
      kind: 'TRANSACTION_CHANGED',
      transaction: {
        kind: 'EXPENSE',
        label: 'Stamps',
        amount: 100,
        date: '2026-12-20',
        transferAccount: null,
      },
      changes: { amount: { from: 7556, to: 100 }, tagsAdded: ['Post'], tagsRemoved: [] },
    });
    // Kept as it was, once renamed then deleted.
    expect(entries[7]?.change).toMatchObject({ transaction: { label: 'Stamps', amount: 100 } });
    expect(entries[6]?.change).toEqual({
      kind: 'TAG_CHANGED',
      tag: { name: 'Mail', color: 'RED' },
      previous: { name: 'Post', color: 'RED' },
    });
    expect(entries[0]?.actor).toEqual({ id: 'ada', name: 'ada', image: null });
  });

  it('write a transfer in both accounts, but not what recurrences add', async () => {
    const source = await call<AccountDetail>('POST', ACCOUNTS, { name: 'Current' });
    const destination = await call<AccountDetail>('POST', ACCOUNTS, { name: 'Savings' });
    await send('POST', '/api/accountant/transfers', {
      sourceAccountId: source.id,
      destinationAccountId: destination.id,
      amount: 5000,
      date: '2026-12-20',
      expenseLabel: 'To Savings',
      incomeLabel: 'From Current',
      tags: [],
    });
    await send('POST', `${ACCOUNTS}/${source.id}/recurrences`, {
      kind: 'EXPENSE',
      label: 'Rent',
      amount: 1000,
      firstDate: '2026-10-05',
      lastMonth: null,
      tags: [],
    });
    // Adds the rent of October to December.
    await send('GET', `${ACCOUNTS}/${source.id}`);

    expect((await entriesOf(source.id)).map(({ change }) => change)).toEqual([
      { kind: 'ACCOUNT_CREATED', name: 'Current' },
      {
        kind: 'TRANSACTION_ADDED',
        transaction: {
          kind: 'EXPENSE',
          label: 'To Savings',
          amount: 5000,
          date: '2026-12-20',
          transferAccount: 'Savings',
        },
      },
      {
        kind: 'RECURRENCE_CREATED',
        recurrence: { kind: 'EXPENSE', label: 'Rent', amount: 1000, day: 5 },
      },
    ]);
    expect((await entriesOf(destination.id)).at(-1)?.change).toMatchObject({
      transaction: { kind: 'INCOME', label: 'From Current', transferAccount: 'Current' },
    });
  });

  it('tell the emails of those invited to the holder only', async () => {
    const { id } = await call<AccountDetail>('POST', ACCOUNTS, { name: 'Joint' });
    await send('POST', `${ACCOUNTS}/${id}/shares`, {
      emails: ['grace@example.com', 'nobody@example.com'],
    });

    const members = async (user: string) =>
      (await entriesOf(id, user)).flatMap(({ change }) =>
        'member' in change ? [change.member] : [],
      );
    expect(await members('ada')).toEqual([
      { email: 'grace@example.com', person: { id: 'grace', name: 'grace', image: null } },
      { email: 'nobody@example.com', person: null },
    ]);
    expect(await members('grace')).toEqual([
      { email: null, person: { id: 'grace', name: 'grace', image: null } },
      { email: null, person: null },
    ]);
    expect((await history(id, 'linus')).statusCode).toBe(404);
  });

  it('give the history page after page', async () => {
    const { id } = await call<AccountDetail>('POST', ACCOUNTS, { name: 'Joint' });
    for (const label of ['A', 'B', 'C', 'D']) {
      await send('POST', `${ACCOUNTS}/${id}/transactions`, { ...STAMP, label });
    }

    const first = (await history(id, 'ada', '?limit=3')).json<ActivityPage>();
    expect(labels(first)).toEqual(['D', 'C', 'B']);
    const second = (
      await history(id, 'ada', `?limit=3&cursor=${first.nextCursor ?? ''}`)
    ).json<ActivityPage>();
    expect(labels(second)).toEqual(['A', null]);
    expect(second.nextCursor).toBeNull();
    expect((await history(id, 'ada', '?cursor=nope')).json()).toEqual({ code: 'INVALID_CURSOR' });
  });
});
