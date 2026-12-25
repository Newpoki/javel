import type { AccountDetail, AccountSummary, Transaction } from '@javel/accountant-utils';
import { createInMemoryAccountant } from '@javel/accountant-utils/testing';
import type { Authenticate } from '@javel/auth-api';
import Fastify, { type FastifyInstance } from 'fastify';

import { accountantRoutes } from './accountant-routes.ts';

/** Tests sign requests in with an `x-user` header; `x-unverified` takes their email away. */
const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  if (typeof user !== 'string') {
    return null;
  }
  const email = request.headers['x-unverified'] === undefined ? `${user}@example.com` : null;
  return { id: user, email, isAdmin: false };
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
  });
});

afterEach(async () => {
  await app.close();
});

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

const call = (
  method: Method,
  url: string,
  payload?: object,
  user = 'ada',
  headers: Record<string, string> = {},
) =>
  app.inject({
    method,
    url,
    headers: { 'x-user': user, ...headers },
    ...(payload === undefined ? {} : { payload }),
  });

async function createAccount(name = 'Joint', user = 'ada') {
  const response = await call('POST', ACCOUNTS, { name }, user);
  expect(response.statusCode).toBe(201);
  return response.json<AccountDetail>();
}

async function share(accountId: string, emails: string[]) {
  const response = await call('POST', `${ACCOUNTS}/${accountId}/shares`, { emails });
  expect(response.statusCode).toBe(200);
  return response.json<AccountDetail>();
}

const accountsOf = async (user: string) =>
  (await call('GET', `${ACCOUNTS}?today=2026-12-20`, undefined, user)).json<AccountSummary[]>();

const namesOf = async (user: string) => (await accountsOf(user)).map(({ name }) => name);

const statusOf = async (method: Method, url: string, user: string, payload?: object) =>
  (await call(method, url, payload, user)).statusCode;

describe('sharing routes', () => {
  it('share an account with emails, the owner seeing who signed up', async () => {
    const { id } = await createAccount();

    const shared = await share(id, ['Grace@Example.com', 'nobody@example.com']);

    expect(shared).toMatchObject({ role: 'owner', shared: true });
    expect(shared.members.map(({ id: _id, ...member }) => member)).toEqual([
      {
        email: 'grace@example.com',
        person: { id: 'grace', name: 'grace', image: null },
      },
      { email: 'nobody@example.com', person: null },
    ]);
    expect(await accountsOf('ada')).toMatchObject([{ id, role: 'owner', shared: true }]);
  });

  it('let guests see and do anything with the account, without the emails', async () => {
    const { id } = await createAccount();
    const own = await createAccount('Mine', 'grace');
    await share(id, ['grace@example.com', 'nobody@example.com']);

    expect(await accountsOf('grace')).toMatchObject([
      { id, role: 'guest', shared: true, holder: { id: 'ada' } },
      { id: own.id, role: 'owner', shared: false },
    ]);
    const seen = (await call('GET', `${ACCOUNTS}/${id}`, undefined, 'grace')).json<AccountDetail>();
    expect(seen).toMatchObject({ role: 'guest', holder: { id: 'ada' } });
    expect(seen.members.map(({ id: _id, ...member }) => member)).toEqual([
      { email: null, person: { id: 'grace', name: 'grace', image: null } },
    ]);

    const added = await call('POST', `${ACCOUNTS}/${id}/transactions`, STAMP, 'grace');
    expect(added.statusCode).toBe(201);
    const { id: transactionId } = added.json<Transaction>();
    const transaction = `${ACCOUNTS}/${id}/transactions/${transactionId}`;
    expect(await statusOf('PUT', transaction, 'grace', { ...STAMP, amount: 100 })).toBe(200);
    expect(await statusOf('PATCH', `${ACCOUNTS}/${id}`, 'grace', { name: 'Ours' })).toBe(200);
    expect(
      await statusOf('POST', `${ACCOUNTS}/${id}/tags`, 'grace', { name: 'Food', color: 'RED' }),
    ).toBe(201);
    const recurrence = {
      kind: 'EXPENSE',
      label: 'Rent',
      amount: 1000,
      firstDate: '2026-12-05',
      lastMonth: null,
      tags: [],
    };
    expect(await statusOf('POST', `${ACCOUNTS}/${id}/recurrences`, 'grace', recurrence)).toBe(201);
    expect(await statusOf('DELETE', transaction, 'grace')).toBe(204);
    expect((await call('GET', `${ACCOUNTS}/${id}`)).json<AccountDetail>()).toMatchObject({
      name: 'Ours',
    });
  });

  it('leave deleting and sharing the account to its owner', async () => {
    const { id } = await createAccount();
    const { members } = await share(id, ['grace@example.com']);

    expect(await statusOf('DELETE', `${ACCOUNTS}/${id}`, 'grace')).toBe(404);
    expect(
      await statusOf('POST', `${ACCOUNTS}/${id}/shares`, 'grace', { emails: ['alan@example.com'] }),
    ).toBe(404);
    expect(await statusOf('DELETE', `${ACCOUNTS}/${id}/shares/${members[0]?.id}`, 'grace')).toBe(
      404,
    );
    expect(await accountsOf('grace')).toHaveLength(1);
  });

  it('give nothing to the others, nor to those whose email is not verified', async () => {
    const { id } = await createAccount();
    await share(id, ['grace@example.com']);

    expect(await statusOf('GET', `${ACCOUNTS}/${id}`, 'linus')).toBe(404);
    expect(await accountsOf('linus')).toEqual([]);
    const unverified = await call('GET', `${ACCOUNTS}/${id}`, undefined, 'grace', {
      'x-unverified': '1',
    });
    expect(unverified.statusCode).toBe(404);
  });

  it('refuse the email of the owner, and more people than allowed', async () => {
    const { id } = await createAccount();
    const url = `${ACCOUNTS}/${id}/shares`;

    const own = await call('POST', url, { emails: ['ada@example.com'] });
    expect(own.statusCode).toBe(409);
    expect(own.json()).toEqual({ code: 'OWN_EMAIL' });
    await share(
      id,
      Array.from({ length: 20 }, (_, index) => `guest${index}@example.com`),
    );
    const tooMany = await call('POST', url, { emails: ['grace@example.com'] });
    expect(tooMany.json()).toEqual({ code: 'TOO_MANY_MEMBERS' });
    expect(
      await statusOf('POST', `${ACCOUNTS}/unknown/shares`, 'ada', {
        emails: ['grace@example.com'],
      }),
    ).toBe(404);
  });

  it('take the access away from a person removed, or who left', async () => {
    const { id } = await createAccount();
    const { members } = await share(id, ['grace@example.com', 'alan@example.com']);
    const grace = members.find(({ email }) => email === 'grace@example.com');

    const removed = await call('DELETE', `${ACCOUNTS}/${id}/shares/${grace?.id}`);
    expect(removed.json<AccountDetail>().members.map(({ email }) => email)).toEqual([
      'alan@example.com',
    ]);
    expect(await statusOf('GET', `${ACCOUNTS}/${id}`, 'grace')).toBe(404);
    expect((await call('DELETE', `${ACCOUNTS}/${id}/shares/${grace?.id}`)).json()).toEqual({
      code: 'SHARE_NOT_FOUND',
    });

    expect(await statusOf('DELETE', `${ACCOUNTS}/${id}/membership`, 'alan')).toBe(204);
    expect(await statusOf('GET', `${ACCOUNTS}/${id}`, 'alan')).toBe(404);
    expect(await statusOf('DELETE', `${ACCOUNTS}/${id}/membership`, 'alan')).toBe(404);
    expect(await statusOf('DELETE', `${ACCOUNTS}/${id}/membership`, 'ada')).toBe(404);
    expect((await call('GET', `${ACCOUNTS}/${id}`)).json<AccountDetail>().shared).toBe(false);
  });

  it('tell who added each transaction, a recurrence adding those of its creator', async () => {
    const { id } = await createAccount();
    await share(id, ['grace@example.com']);
    await call('POST', `${ACCOUNTS}/${id}/transactions`, STAMP);
    await call('POST', `${ACCOUNTS}/${id}/transactions`, { ...STAMP, label: 'Gift' }, 'grace');
    const rent = {
      kind: 'EXPENSE',
      label: 'Rent',
      amount: 1000,
      firstDate: '2026-01-05',
      lastMonth: '2026-01',
      tags: [],
    };
    await call('POST', `${ACCOUNTS}/${id}/recurrences`, rent, 'grace');

    const { transactions } = (await call('GET', `${ACCOUNTS}/${id}`)).json<AccountDetail>();
    expect(transactions.map(({ label, createdBy }) => [label, createdBy?.id])).toEqual([
      ['Gift', 'grace'],
      ['Stamps', 'ada'],
      ['Rent', 'grace'],
    ]);
    expect(transactions[1]?.createdBy).toEqual({ id: 'ada', name: 'ada', image: null });
    expect(Number.isNaN(Date.parse(transactions[0]?.createdAt ?? ''))).toBe(false);
  });

  it('transfer between an account shared and one of its own, both sides going together', async () => {
    const { id } = await createAccount();
    const own = await createAccount('Mine', 'grace');
    await share(id, ['grace@example.com']);
    const transfer = {
      sourceAccountId: id,
      destinationAccountId: own.id,
      amount: 5000,
      date: '2026-12-20',
      expenseLabel: 'To Mine',
      incomeLabel: 'From Joint',
      tags: [],
    };

    expect(await statusOf('POST', '/api/accountant/transfers', 'ada', transfer)).toBe(404);
    expect(await statusOf('POST', '/api/accountant/transfers', 'grace', transfer)).toBe(204);

    const income = (await call('GET', `${ACCOUNTS}/${own.id}`, undefined, 'grace'))
      .json<AccountDetail>()
      .transactions.at(0);
    expect(income).toMatchObject({ label: 'From Joint', transferAccount: { id } });
    // Grace's own account is not shared: the other side goes in Ada's, all the same.
    const url = `${ACCOUNTS}/${own.id}/transactions/${income?.id}`;
    expect(await statusOf('DELETE', url, 'grace')).toBe(204);
    expect((await call('GET', `${ACCOUNTS}/${id}`)).json<AccountDetail>().transactions).toEqual([]);
  });
});

/** Connects a user; `received` empties what they were told since the last call. */
async function connect(user: string) {
  const response = await app.inject({
    method: 'GET',
    url: '/api/accountant/events',
    headers: { 'x-user': user },
    payloadAsStream: true,
  });
  let text = '';
  response.stream().on('data', (chunk: Buffer) => {
    text += chunk.toString();
  });
  const received = async () => {
    // Lets what was just written reach the stream.
    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });
    const events = text
      .split('\n\n')
      .filter((event) => event.startsWith('data: '))
      .map((event): unknown => JSON.parse(event.slice('data: '.length)));
    text = '';
    return events;
  };
  return { response, received };
}

describe('the order of the accounts', () => {
  const ORDER = '/api/accountant/account-order';

  it('is that of each person, the accounts never placed coming last', async () => {
    const first = await createAccount('First');
    const second = await createAccount('Second');
    const third = await createAccount('Third');
    await share(first.id, ['grace@example.com']);
    await share(second.id, ['grace@example.com']);

    const accountIds = [third.id, first.id, second.id];
    expect(await statusOf('PUT', ORDER, 'ada', { accountIds })).toBe(204);
    expect(await namesOf('ada')).toEqual(['Third', 'First', 'Second']);
    expect(await namesOf('grace')).toEqual(['First', 'Second']);

    await createAccount('Fourth');
    expect(await namesOf('ada')).toEqual(['Third', 'First', 'Second', 'Fourth']);
  });

  it('leaves out the accounts out of reach, and refuses one placed twice', async () => {
    const other = await createAccount('Other', 'grace');
    const first = await createAccount('First');
    const second = await createAccount('Second');

    const accountIds = [other.id, 'missing', second.id, first.id];
    expect(await statusOf('PUT', ORDER, 'ada', { accountIds })).toBe(204);
    expect(await namesOf('ada')).toEqual(['Second', 'First']);
    expect(await statusOf('PUT', ORDER, 'ada', { accountIds: [first.id, first.id] })).toBe(400);
    expect(
      (await app.inject({ method: 'PUT', url: ORDER, payload: { accountIds } })).statusCode,
    ).toBe(401);
  });
});

describe('live updates', () => {
  it('is for signed-in users', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/accountant/events' });

    expect(response.statusCode).toBe(401);
  });

  it('tells the members of a shared account, and nobody else, about every change', async () => {
    const joint = await createAccount();
    await share(joint.id, ['grace@example.com']);
    const [owner, guest, stranger] = await Promise.all(['ada', 'grace', 'alan'].map(connect));
    const stamp = (
      await call('POST', `${ACCOUNTS}/${joint.id}/transactions`, STAMP)
    ).json<Transaction>();
    const tag = (
      await call('POST', `${ACCOUNTS}/${joint.id}/tags`, { name: 'Post', color: 'RED' }, 'grace')
    ).json<{ id: string }>();
    await owner?.received();
    await guest?.received();
    const changes = [
      () => call('PATCH', `${ACCOUNTS}/${joint.id}`, { name: 'Ours' }, 'grace'),
      () => call('POST', `${ACCOUNTS}/${joint.id}/transactions`, STAMP, 'grace'),
      () => call('PUT', `${ACCOUNTS}/${joint.id}/transactions/${stamp.id}`, STAMP),
      () => call('DELETE', `${ACCOUNTS}/${joint.id}/transactions/${stamp.id}`),
      () => call('PUT', `${ACCOUNTS}/${joint.id}/tags/${tag.id}`, { name: 'Mail', color: 'RED' }),
      () => call('DELETE', `${ACCOUNTS}/${joint.id}/tags/${tag.id}`, undefined, 'grace'),
      () =>
        call('POST', `${ACCOUNTS}/${joint.id}/recurrences`, {
          ...STAMP,
          firstDate: '2026-12-05',
          lastMonth: null,
        }),
      () => share(joint.id, ['alan@example.com']),
    ];

    expect(owner?.response.headers['content-type']).toBe('text/event-stream');
    for (const change of changes) {
      await change();
      expect(await owner?.received()).toEqual([{ accountId: joint.id }]);
      expect(await guest?.received()).toEqual([{ accountId: joint.id }]);
    }
    expect(await stranger?.received()).toEqual([]);
  });

  it('tells both sides of a transfer, but nothing of refused changes nor of accounts not shared', async () => {
    const joint = await createAccount();
    const own = await createAccount('Own', 'grace');
    await share(joint.id, ['grace@example.com']);
    const [owner, guest] = await Promise.all(['ada', 'grace'].map(connect));

    await call(
      'POST',
      '/api/accountant/transfers',
      {
        sourceAccountId: own.id,
        destinationAccountId: joint.id,
        amount: 100,
        date: '2026-12-20',
        expenseLabel: 'Out',
        incomeLabel: 'In',
        tags: [],
      },
      'grace',
    );
    expect(await owner?.received()).toEqual([{ accountId: joint.id }]);
    // Her own account is shared with nobody.
    expect(await guest?.received()).toEqual([{ accountId: joint.id }]);

    expect(await statusOf('DELETE', `${ACCOUNTS}/${joint.id}`, 'grace')).toBe(404);
    expect(await statusOf('POST', `${ACCOUNTS}/${own.id}/transactions`, 'ada', STAMP)).toBe(404);
    expect(await owner?.received()).toEqual([]);
    expect(await guest?.received()).toEqual([]);
  });

  it('tells those who lose access once, then nothing more', async () => {
    const joint = await createAccount();
    const { members } = await share(joint.id, ['grace@example.com', 'alan@example.com']);
    const [grace, alan] = await Promise.all(['grace', 'alan'].map(connect));
    const graceShare = members.find(({ email }) => email === 'grace@example.com');

    await call('DELETE', `${ACCOUNTS}/${joint.id}/shares/${graceShare?.id ?? ''}`);
    await call('DELETE', `${ACCOUNTS}/${joint.id}/membership`, undefined, 'alan');
    expect(await grace?.received()).toEqual([{ accountId: joint.id }]);
    expect(await alan?.received()).toEqual([{ accountId: joint.id }, { accountId: joint.id }]);

    await call('POST', `${ACCOUNTS}/${joint.id}/transactions`, STAMP);
    expect(await grace?.received()).toEqual([]);
    expect(await alan?.received()).toEqual([]);
  });
});
