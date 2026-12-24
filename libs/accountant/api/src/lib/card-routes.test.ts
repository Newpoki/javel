import type { AccountDetail, Card, CreatedCard } from '@javel/accountant-utils';
import { createInMemoryAccountant } from '@javel/accountant-utils/testing';
import type { Authenticate } from '@javel/auth-api';
import Fastify, { type FastifyInstance } from 'fastify';

import { accountantRoutes } from './accountant-routes.ts';

/** Tests sign requests in with an `x-user` header, the verified email of the user following. */
const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  return typeof user === 'string'
    ? { id: user, email: `${user}@example.com`, isAdmin: false }
    : null;
};

const ACCOUNTS = '/api/accountant/accounts';
const CARD = { skin: 'lcl-classic', holderName: 'Ada Lovelace', lastDigits: '012' };

let app: FastifyInstance;
let accountId: string;

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

const call = (method: Method, url: string, payload?: object, user = 'ada') =>
  app.inject({
    method,
    url,
    headers: { 'x-user': user },
    ...(payload === undefined ? {} : { payload }),
  });

const cardsUrl = () => `${ACCOUNTS}/${accountId}/cards`;

async function createCard(changes: object = {}, user = 'ada') {
  const response = await call('POST', cardsUrl(), { ...CARD, ...changes }, user);
  expect(response.statusCode).toBe(201);
  return response.json<CreatedCard>();
}

const listCards = async (user = 'ada') =>
  (await call('GET', cardsUrl(), undefined, user)).json<Card[]>();

beforeEach(async () => {
  app = Fastify();
  await app.register(accountantRoutes, {
    repository: createInMemoryAccountant(),
    authenticate,
    googleAccessToken: async () => null,
  });
  const response = await call('POST', ACCOUNTS, { name: 'Current' });
  accountId = response.json<AccountDetail>().id;
});

afterEach(async () => {
  await app.close();
});

describe('card routes', () => {
  it('add several cards to an account, each with its own token, told once', async () => {
    const first = await createCard();
    const second = await createCard({ skin: 'black', lastDigits: '987' });

    expect(first.token).not.toBe(second.token);
    expect(first.token.length).toBeGreaterThanOrEqual(43);
    expect(await listCards()).toEqual([
      { id: first.card.id, ...CARD, lastUsedAt: null },
      { id: second.card.id, ...CARD, skin: 'black', lastDigits: '987', lastUsedAt: null },
    ]);
  });

  it.each([{ lastDigits: '12' }, { lastDigits: '1234' }, { skin: 'unknown' }, { holderName: ' ' }])(
    'refuse a card with %j',
    async (changes) => {
      const response = await call('POST', cardsUrl(), { ...CARD, ...changes });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ code: 'INVALID_INPUT' });
    },
  );

  it('change then delete a card', async () => {
    const { card } = await createCard();
    const url = `${cardsUrl()}/${card.id}`;

    const changed = await call('PUT', url, { ...CARD, skin: 'blue' });
    expect(changed.json()).toMatchObject({ id: card.id, skin: 'blue' });
    expect((await call('DELETE', url)).statusCode).toBe(204);
    expect(await listCards()).toEqual([]);
    expect((await call('DELETE', url)).json()).toEqual({ code: 'CARD_NOT_FOUND' });
  });

  it('keep the cards of each member of an account to themselves', async () => {
    const { card } = await createCard();
    expect((await call('GET', cardsUrl(), undefined, 'grace')).statusCode).toBe(404);
    await call('POST', `${ACCOUNTS}/${accountId}/shares`, { emails: ['grace@example.com'] });
    await createCard({ lastDigits: '555' }, 'grace');

    expect(await listCards('grace')).toMatchObject([{ lastDigits: '555' }]);
    expect(await listCards()).toMatchObject([{ lastDigits: '012' }]);
    const url = `${cardsUrl()}/${card.id}`;
    expect((await call('PUT', url, CARD, 'grace')).statusCode).toBe(404);
    expect((await call('DELETE', url, undefined, 'grace')).statusCode).toBe(404);
  });
});
