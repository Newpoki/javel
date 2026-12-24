import type { AccountDetail, AccountSummary, Card, CreatedCard } from '@javel/accountant-utils';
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

/** Sends a payment as a phone does, without any session. */
const pay = (token: string, payload: object, headers: Record<string, string> = {}) =>
  app.inject({
    method: 'POST',
    url: '/api/accountant/card-payments',
    headers: { authorization: `Bearer ${token}`, ...headers },
    payload,
  });

async function transactions() {
  const response = await call('GET', `${ACCOUNTS}/${accountId}`);
  return response.json<AccountDetail>().transactions;
}

const COFFEE = { amount: '12,34\u00A0€', merchant: 'Monoprix' };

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
  vi.useRealTimers();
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

describe('card payments', () => {
  it('add an expense to the account of the card, for whoever added the card', async () => {
    const first = await createCard();
    const second = await createCard({ lastDigits: '987' });

    const response = await pay(first.token, COFFEE);
    expect(response.statusCode).toBe(201);
    expect(response.headers['content-type']).toContain('text/plain');
    expect(response.body).toBe('12,34\u00A0€ chez Monoprix ajoutés à Current.');
    await pay(second.token, { amount: 5, merchant: 'Bakery' });

    expect(await transactions()).toMatchObject([
      { kind: 'EXPENSE', label: 'Bakery', amount: 500, createdBy: { id: 'ada' }, tags: [] },
      { kind: 'EXPENSE', label: 'Monoprix', amount: 1234, createdBy: { id: 'ada' } },
    ]);
    // The bank only debits them later.
    expect((await transactions()).map(({ debitedAt }) => debitedAt)).toEqual([null, null]);
  });

  it('tell when a card was last used, and that the account has cards', async () => {
    const { token } = await createCard();
    await pay(token, COFFEE);

    expect((await listCards())[0]?.lastUsedAt).toEqual(expect.any(String));
    const accounts = await call('GET', `${ACCOUNTS}?today=2026-12-20`);
    expect(accounts.json<AccountSummary[]>()).toMatchObject([{ hasCards: true }]);
  });

  it('tell which card paid, to its owner only, even once it is deleted', async () => {
    await call('POST', `${ACCOUNTS}/${accountId}/shares`, { emails: ['grace@example.com'] });
    const { card, token } = await createCard();
    await pay(token, COFFEE);
    await call('POST', `${ACCOUNTS}/${accountId}/transactions`, {
      kind: 'EXPENSE',
      label: 'By hand',
      amount: 100,
      date: '2020-01-01',
      tags: [],
    });
    await call('DELETE', `${cardsUrl()}/${card.id}`);

    const paid = { card: { skin: 'lcl-classic', lastDigits: '012' } };
    expect((await transactions()).map(({ cardPayment }) => cardPayment)).toEqual([paid, null]);
    const shared = await call('GET', `${ACCOUNTS}/${accountId}`, undefined, 'grace');
    expect(shared.json<AccountDetail>().transactions.map(({ cardPayment }) => cardPayment)).toEqual(
      [{ card: null }, null],
    );
  });

  it('answer in the language of the phone', async () => {
    const { token } = await createCard();

    const response = await pay(token, COFFEE, { 'accept-language': 'en-GB,en;q=0.9' });

    expect(response.body).toBe('€12.34 at Monoprix added to Current.');
  });

  it.each([{}, { amount: '' }, { amount: '0,00 €' }, { amount: '$5.00' }, { amount: null }])(
    'add nothing without an amount in euros: %j',
    async (payload) => {
      const { token } = await createCard();

      const response = await pay(token, { merchant: 'Monoprix', ...payload });

      expect(response.statusCode).toBe(422);
      expect(response.body).toContain('chez Monoprix reçu sans montant en euros');
      expect(await transactions()).toEqual([]);
      expect((await listCards())[0]?.lastUsedAt).toBeNull();
    },
  );

  it('name the expense after the card without a merchant, and cut long names', async () => {
    const { token } = await createCard();

    await pay(token, { amount: '1 €', merchant: ' ' });
    await pay(token, { amount: '2 €', merchant: 'a'.repeat(150) });
    await pay(token, { amount: '3 €', merchant: `${'a'.repeat(99)}🥐` });

    const labels = (await transactions()).map(({ label }) => label);
    expect(labels).toEqual(['a'.repeat(99), 'a'.repeat(100), 'Paiement carte X012']);
  });

  it('point out the same payment again within five minutes, which they still add', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T10:00:00Z') });
    const { token } = await createCard();
    const other = await createCard({ lastDigits: '987' });
    await pay(token, COFFEE);

    vi.setSystemTime(new Date('2026-12-20T10:04:00Z'));
    expect((await pay(other.token, COFFEE)).body).not.toContain('Doublon');
    expect((await pay(token, { ...COFFEE, amount: '1 €' })).body).not.toContain('Doublon');
    const repeated = await pay(token, COFFEE);
    expect(repeated.statusCode).toBe(201);
    expect(repeated.body).toContain('Doublon possible');
    vi.setSystemTime(new Date('2026-12-20T10:09:01Z'));
    expect((await pay(token, COFFEE)).body).not.toContain('Doublon');

    expect(await transactions()).toHaveLength(5);
  });

  it('date the expense from the day in France', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T23:30:00Z') });
    const { token } = await createCard();

    await pay(token, COFFEE);

    expect(await transactions()).toMatchObject([{ date: '2026-12-21' }]);
  });

  it('refuse an unknown token, that of a deleted card, or none', async () => {
    const { card, token } = await createCard();
    await call('DELETE', `${cardsUrl()}/${card.id}`);

    expect((await pay(token, COFFEE)).statusCode).toBe(401);
    expect((await pay('unknown', COFFEE)).body).toContain('n’est plus liée');
    const anonymous = await call('POST', '/api/accountant/card-payments', COFFEE);
    expect(anonymous.statusCode).toBe(401);
    expect(await transactions()).toEqual([]);
  });

  it('refuse the card of somebody who lost access to the account', async () => {
    const shares = `${ACCOUNTS}/${accountId}/shares`;
    await call('POST', shares, { emails: ['grace@example.com'] });
    const { token } = await createCard({}, 'grace');
    expect((await pay(token, COFFEE)).statusCode).toBe(201);

    await call('DELETE', `${ACCOUNTS}/${accountId}/membership`, undefined, 'grace');

    expect((await pay(token, COFFEE)).statusCode).toBe(401);
    expect(await transactions()).toHaveLength(1);
  });

  it('open nothing else with the token of a card', async () => {
    const { token } = await createCard();
    const headers = { authorization: `Bearer ${token}` };

    for (const url of [ACCOUNTS, `${ACCOUNTS}/${accountId}`, cardsUrl()]) {
      // oxlint-disable-next-line no-await-in-loop -- few requests, one after the other.
      const response = await app.inject({ method: 'GET', url, headers });
      expect(response.statusCode).toBe(401);
    }
  });
});
