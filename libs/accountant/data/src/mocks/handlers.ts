import {
  ACTIVITY_PAGE_SIZE,
  accountBodySchema,
  accountOrderBodySchema,
  cardBodySchema,
  exportBodySchema,
  latestMonth,
  recurrenceBodySchema,
  recurrenceUpdateSchema,
  tagBodySchema,
  transactionBodySchema,
  transferBodySchema,
  updateAccountBodySchema,
  type AccountantErrorCode,
  type AccountDetail,
  type ExportBody,
  type ExportRefusal,
  type Tag,
  type TagSummary,
  type Transaction,
} from '@javel/accountant-utils';
import {
  createInMemoryAccountant,
  type InMemoryAccountantOptions,
} from '@javel/accountant-utils/testing';
import { shareBodySchema } from '@javel/shared-utils/sharing';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { z } from 'zod';

const fail = (status: number, code: AccountantErrorCode) => HttpResponse.json({ code }, { status });

const answer = (result: JsonBodyType | null, missing: AccountantErrorCode, status = 200) =>
  result === null ? fail(404, missing) : HttpResponse.json(result, { status });

const answerDone = (done: boolean, missing: AccountantErrorCode) =>
  done ? new HttpResponse(null, { status: 204 }) : fail(404, missing);

const read = async <T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> =>
  schema.parse(await request.json());

const param = (value: string | readonly string[] | undefined) => String(value);

/** The day the web application sent as `today`. */
const today = (request: Request) => new URL(request.url).searchParams.get('today') ?? '';

/** The user whose accounts are mocked, as in the mocked session. */
export const mockHolder = { id: 'mock-user', name: 'Ada Lovelace', image: null };
/** The mocked user as the API knows them, with their verified email. */
const mockUser = { id: mockHolder.id, email: 'ada@example.com' };

/** Somebody else, who may share an account with the mocked user. */
export const mockGuest = { id: 'grace', name: 'Grace Hopper', image: null };

/** An account of the mocked user, empty unless told otherwise. */
export function mockAccount(changes: Partial<AccountDetail> = {}): AccountDetail {
  return {
    id: 'current',
    name: 'Compte courant',
    holder: mockHolder,
    role: 'owner',
    shared: false,
    members: [],
    transactions: [],
    hasExportDocument: false,
    ...changes,
  };
}

/** The opening transaction of an account: what it held when created, long ago. */
export function mockOpening(initialBalance: number, date = '2025-01-01'): Transaction {
  return {
    id: 'opening',
    kind: initialBalance > 0 ? 'INCOME' : 'EXPENSE',
    label: 'Solde de départ',
    amount: Math.abs(initialBalance),
    currency: 'EUR',
    date,
    transferAccount: null,
    recurrenceId: null,
    tags: [],
    createdBy: mockHolder,
    createdAt: `${date}T08:00:00.000Z`,
    opening: true,
    debitedAt: `${date}T00:00:00.000Z`,
    cardPayment: null,
  };
}

/** A tag of an account, of the one of {@link mockAccount} unless told otherwise. */
export function mockTag(
  changes: Partial<Tag & { accountId: string }> = {},
): Tag & { accountId: string } {
  return { id: 'post', name: 'Poste', color: 'RED', accountId: 'current', ...changes };
}

/** What the mocked Google account allows, and the documents it already has. */
export type MockGoogleOptions = {
  /** Whether the user let Javel create files in their Google Drive; true by default. */
  granted?: boolean;
  /** The months already in the document of accounts, with how many transactions, by account id. */
  documents?: Record<string, Record<string, number>>;
};

const answerTag = (tag: TagSummary | 'TAKEN' | null, status = 200) =>
  tag === 'TAKEN' ? fail(409, 'TAG_NAME_TAKEN') : answer(tag, 'TAG_NOT_FOUND', status);

/**
 * Mocks of the Accountant API, for tests only (MSW `setupServer`), over accounts kept in memory:
 * `accountant` gives tests what was saved.
 */
export function createAccountantMocks({
  google = {},
  now = () => new Date(),
  ...options
}: InMemoryAccountantOptions & {
  google?: MockGoogleOptions;
  /** The time it is, for recurrences to add their transactions up to its month. */
  now?: () => Date;
} = {}) {
  const accountant = createInMemoryAccountant({
    people: [
      { ...mockHolder, email: mockUser.email },
      { ...mockGuest, email: 'grace@example.com' },
    ],
    ...options,
  });
  const { granted = true, documents = {} } = google;
  /** The months of the document of each account, with how many transactions. */
  const sheets = new Map(
    Object.entries(documents).map(([accountId, months]) => [
      accountId,
      new Map(Object.entries(months)),
    ]),
  );
  const exports: ExportBody[] = [];
  const accounts = '/api/accountant/accounts';
  const tags = '/api/accountant/accounts/:accountId/tags';
  const cards = '/api/accountant/accounts/:accountId/cards';

  const catchUp = () => accountant.catchUp(mockUser, latestMonth(now()));

  const handlers = [
    http.get(accounts, async ({ request }) => {
      await catchUp();
      return HttpResponse.json(await accountant.listAccounts(mockUser, today(request)));
    }),
    http.post(accounts, async ({ request }) =>
      HttpResponse.json(
        await accountant.createAccount(mockUser, await read(request, accountBodySchema)),
        { status: 201 },
      ),
    ),
    http.put('/api/accountant/account-order', async ({ request }) => {
      const { accountIds } = await read(request, accountOrderBodySchema);
      await accountant.reorderAccounts(mockUser, accountIds);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(`${accounts}/:accountId`, async ({ params }) => {
      await catchUp();
      return answer(
        await accountant.getAccount(mockUser, param(params['accountId'])),
        'ACCOUNT_NOT_FOUND',
      );
    }),
    http.get(`${accounts}/:accountId/activity`, async ({ params, request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      const position =
        cursor === null
          ? undefined
          : z.object({ date: z.iso.datetime(), id: z.string() }).parse(JSON.parse(atob(cursor)));
      return answer(
        await accountant.listActivity(mockUser, param(params['accountId']), {
          limit: ACTIVITY_PAGE_SIZE,
          ...(position === undefined
            ? {}
            : { cursor: { date: new Date(position.date), id: position.id } }),
        }),
        'ACCOUNT_NOT_FOUND',
      );
    }),
    http.get(`${accounts}/:accountId/recurrences`, async ({ params }) =>
      answer(
        await accountant.listRecurrences(mockUser, param(params['accountId'])),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.post(`${accounts}/:accountId/recurrences`, async ({ params, request }) => {
      const recurrence = await accountant.createRecurrence(
        mockUser,
        param(params['accountId']),
        await read(request, recurrenceBodySchema),
      );
      await catchUp();
      return answer(recurrence, 'ACCOUNT_NOT_FOUND', 201);
    }),
    http.put('/api/accountant/recurrences/:recurrenceId', async ({ params, request }) => {
      const recurrence = await accountant.updateRecurrence(
        mockUser,
        param(params['recurrenceId']),
        await read(request, recurrenceUpdateSchema),
      );
      if (recurrence === 'INVALID') {
        return fail(400, 'INVALID_INPUT');
      }
      await catchUp();
      return answer(recurrence, 'RECURRENCE_NOT_FOUND');
    }),
    http.delete('/api/accountant/recurrences/:recurrenceId', async ({ params, request }) =>
      answerDone(
        await accountant.stopRecurrence(mockUser, param(params['recurrenceId']), today(request)),
        'RECURRENCE_NOT_FOUND',
      ),
    ),
    http.patch(`${accounts}/:accountId`, async ({ params, request }) =>
      answer(
        await accountant.updateAccount(
          mockUser,
          param(params['accountId']),
          await read(request, updateAccountBodySchema),
        ),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.post(`${accounts}/:accountId/shares`, async ({ params, request }) => {
      const account = await accountant.shareAccount(
        mockUser,
        param(params['accountId']),
        (await read(request, shareBodySchema)).emails,
      );
      return typeof account === 'string'
        ? fail(409, account)
        : answer(account, 'ACCOUNT_NOT_FOUND');
    }),
    http.delete(`${accounts}/:accountId/shares/:shareId`, async ({ params }) =>
      answer(
        await accountant.removeAccountShare(
          mockUser,
          param(params['accountId']),
          param(params['shareId']),
        ),
        'SHARE_NOT_FOUND',
      ),
    ),
    http.delete(`${accounts}/:accountId/membership`, async ({ params }) =>
      answerDone(
        await accountant.leaveAccount(mockUser, param(params['accountId'])),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.delete(`${accounts}/:accountId`, async ({ params }) =>
      answerDone(
        await accountant.deleteAccount(mockUser, param(params['accountId'])),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.post(`${accounts}/:accountId/transactions`, async ({ params, request }) =>
      answer(
        await accountant.addTransaction(
          mockUser,
          param(params['accountId']),
          await read(request, transactionBodySchema),
        ),
        'ACCOUNT_NOT_FOUND',
        201,
      ),
    ),
    http.post('/api/accountant/transfers', async ({ request }) =>
      answerDone(
        await accountant.transfer(mockUser, await read(request, transferBodySchema)),
        'ACCOUNT_NOT_FOUND',
      ),
    ),
    http.put(`${accounts}/:accountId/transactions/:transactionId`, async ({ params, request }) =>
      answer(
        await accountant.updateTransaction(
          mockUser,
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
          mockUser,
          param(params['accountId']),
          param(params['transactionId']),
        ),
        'TRANSACTION_NOT_FOUND',
      ),
    ),
    http.post(`${accounts}/:accountId/export`, async ({ params, request }) => {
      const accountId = param(params['accountId']);
      const document = await accountant.getExportDocument(mockUser, accountId);
      if (document === null) {
        return fail(404, 'ACCOUNT_NOT_FOUND');
      }
      if (!granted) {
        return HttpResponse.json({ code: 'GOOGLE_PERMISSION_REQUIRED' }, { status: 403 });
      }
      const body = await read(request, exportBodySchema);
      const months = sheets.get(accountId) ?? new Map<string, number>();
      if (document.spreadsheetId === null && body.newDocumentName === undefined) {
        return HttpResponse.json({ code: 'DOCUMENT_MISSING' }, { status: 409 });
      }
      const existing = body.months.filter(({ month }) => months.has(month));
      if (existing.some(({ month }) => !body.overwrite.includes(month))) {
        const refusal: ExportRefusal = {
          code: 'MONTHS_ALREADY_EXPORTED',
          months: existing.map(({ month }) => ({ month, count: months.get(month) ?? 0 })),
        };
        return HttpResponse.json(refusal, { status: 409 });
      }
      exports.push(body);
      await accountant.setExportDocument(mockUser, accountId, `document-of-${accountId}`);
      for (const { month, incomes, expenses, transfers } of body.months) {
        months.set(month, incomes.length + expenses.length + transfers.length);
      }
      sheets.set(accountId, months);
      await accountant.recordExport(
        mockUser,
        accountId,
        body.months.map(({ month }) => month),
      );
      return HttpResponse.json({
        url: `https://docs.google.com/spreadsheets/d/document-of-${accountId}/edit`,
        added: body.months.filter((month) => !existing.includes(month)).map(({ month }) => month),
        replaced: existing.map(({ month }) => month),
        verified: true,
        locked: true,
      });
    }),
    http.get(tags, async ({ params }) =>
      answer(await accountant.listTags(mockUser, param(params['accountId'])), 'ACCOUNT_NOT_FOUND'),
    ),
    http.post(tags, async ({ params, request }) =>
      answerTag(
        await accountant.createTag(
          mockUser,
          param(params['accountId']),
          await read(request, tagBodySchema),
        ),
        201,
      ),
    ),
    http.put(`${tags}/:tagId`, async ({ params, request }) =>
      answerTag(
        await accountant.updateTag(
          mockUser,
          param(params['accountId']),
          param(params['tagId']),
          await read(request, tagBodySchema),
        ),
      ),
    ),
    http.delete(`${tags}/:tagId`, async ({ params }) =>
      answerDone(
        await accountant.deleteTag(mockUser, param(params['accountId']), param(params['tagId'])),
        'TAG_NOT_FOUND',
      ),
    ),
    http.get(cards, async ({ params }) =>
      answer(await accountant.listCards(mockUser, param(params['accountId'])), 'ACCOUNT_NOT_FOUND'),
    ),
    http.post(cards, async ({ params, request }) => {
      const card = await accountant.createCard(
        mockUser,
        param(params['accountId']),
        await read(request, cardBodySchema),
        'hash',
      );
      return answer(
        card === null ? null : { card, token: `token-of-${card.id}` },
        'ACCOUNT_NOT_FOUND',
        201,
      );
    }),
    http.put(`${cards}/:cardId`, async ({ params, request }) =>
      answer(
        await accountant.updateCard(
          mockUser,
          param(params['accountId']),
          param(params['cardId']),
          await read(request, cardBodySchema),
        ),
        'CARD_NOT_FOUND',
      ),
    ),
    http.delete(`${cards}/:cardId`, async ({ params }) =>
      answerDone(
        await accountant.deleteCard(mockUser, param(params['accountId']), param(params['cardId'])),
        'CARD_NOT_FOUND',
      ),
    ),
  ];

  return { handlers, accountant, exports };
}
