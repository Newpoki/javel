import {
  accountBodySchema,
  tagBodySchema,
  transactionBodySchema,
  transferBodySchema,
  updateAccountBodySchema,
  type AccountantErrorCode,
  type AccountDetail,
  type Tag,
  type TagSummary,
} from '@javel/accountant-utils';
import {
  createInMemoryAccountant,
  type InMemoryAccountantOptions,
} from '@javel/accountant-utils/testing';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import type { z } from 'zod';

const fail = (status: number, code: AccountantErrorCode) => HttpResponse.json({ code }, { status });

const answer = (result: JsonBodyType | null, missing: AccountantErrorCode, status = 200) =>
  result === null ? fail(404, missing) : HttpResponse.json(result, { status });

const answerDone = (done: boolean, missing: AccountantErrorCode) =>
  done ? new HttpResponse(null, { status: 204 }) : fail(404, missing);

const read = async <T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> =>
  schema.parse(await request.json());

const param = (value: string | readonly string[] | undefined) => String(value);

/** The user whose accounts are mocked, as in the mocked session. */
export const mockHolder = { id: 'mock-user', name: 'Ada Lovelace', image: null };

/** An account of the mocked user, empty unless told otherwise. */
export function mockAccount(changes: Partial<AccountDetail> = {}): AccountDetail {
  return {
    id: 'current',
    name: 'Compte courant',
    holder: mockHolder,
    initialBalance: 0,
    transactions: [],
    hasExportDocument: false,
    ...changes,
  };
}

/** A tag of the mocked user. */
export function mockTag(changes: Partial<Tag> = {}): Tag & { ownerId: string } {
  return { id: 'post', name: 'Poste', color: 'RED', ownerId: mockHolder.id, ...changes };
}

const answerTag = (tag: TagSummary | 'TAKEN' | null, status = 200) =>
  tag === 'TAKEN' ? fail(409, 'TAG_NAME_TAKEN') : answer(tag, 'TAG_NOT_FOUND', status);

/**
 * Mocks of the Accountant API, for tests only (MSW `setupServer`), over accounts kept in memory:
 * `accountant` gives tests what was saved.
 */
export function createAccountantMocks(options: InMemoryAccountantOptions = {}) {
  const accountant = createInMemoryAccountant({ people: [mockHolder], ...options });
  const accounts = '/api/accountant/accounts';
  const tags = '/api/accountant/tags';

  const handlers = [
    http.get(accounts, async ({ request }) =>
      HttpResponse.json(
        await accountant.listAccounts(
          mockHolder,
          new URL(request.url).searchParams.get('today') ?? '',
        ),
      ),
    ),
    http.post(accounts, async ({ request }) =>
      HttpResponse.json(
        await accountant.createAccount(mockHolder, await read(request, accountBodySchema)),
        { status: 201 },
      ),
    ),
    http.get(`${accounts}/:accountId`, async ({ params }) =>
      answer(
        await accountant.getAccount(mockHolder, param(params['accountId'])),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.patch(`${accounts}/:accountId`, async ({ params, request }) =>
      answer(
        await accountant.updateAccount(
          mockHolder,
          param(params['accountId']),
          await read(request, updateAccountBodySchema),
        ),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.delete(`${accounts}/:accountId`, async ({ params }) =>
      answerDone(
        await accountant.deleteAccount(mockHolder, param(params['accountId'])),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.post(`${accounts}/:accountId/transactions`, async ({ params, request }) =>
      answer(
        await accountant.addTransaction(
          mockHolder,
          param(params['accountId']),
          await read(request, transactionBodySchema),
        ),
        'ACCOUNT_NOT_FOUND',
        201,
      ),
    ),
    http.post('/api/accountant/transfers', async ({ request }) =>
      answerDone(
        await accountant.transfer(mockHolder, await read(request, transferBodySchema)),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.put(`${accounts}/:accountId/transactions/:transactionId`, async ({ params, request }) =>
      answer(
        await accountant.updateTransaction(
          mockHolder,
          param(params['accountId']),
          param(params['transactionId']),
          await read(request, transactionBodySchema),
        ),
        'TRANSACTION_NOT_FOUND',
      ),
    ),
    http.delete(`${accounts}/:accountId/transactions/:transactionId`, async ({ params }) =>
      answerDone(
        await accountant.deleteTransaction(
          mockHolder,
          param(params['accountId']),
          param(params['transactionId']),
        ),
        'TRANSACTION_NOT_FOUND',
      ),
    ),
    http.get(tags, async () => HttpResponse.json(await accountant.listTags(mockHolder))),
    http.post(tags, async ({ request }) =>
      answerTag(await accountant.createTag(mockHolder, await read(request, tagBodySchema)), 201),
    ),
    http.put(`${tags}/:tagId`, async ({ params, request }) =>
      answerTag(
        await accountant.updateTag(
          mockHolder,
          param(params['tagId']),
          await read(request, tagBodySchema),
        ),
      ),
    ),
    http.delete(`${tags}/:tagId`, async ({ params }) =>
      answerDone(await accountant.deleteTag(mockHolder, param(params['tagId'])), 'TAG_NOT_FOUND'),
    ),
  ];

  return { handlers, accountant };
}
