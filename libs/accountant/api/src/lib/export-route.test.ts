import type {
  AccountDetail,
  ExportBody,
  ExportMonth,
  ExportRefusal,
  ExportResult,
} from '@javel/accountant-utils';
import { GOOGLE_EXPORT_SCOPE } from '@javel/accountant-utils';
import { createInMemoryAccountant } from '@javel/accountant-utils/testing';
import type { Authenticate, GoogleAccessToken } from '@javel/auth-api';
import Fastify, { type FastifyInstance } from 'fastify';

import { accountantRoutes } from './accountant-routes.ts';
import { createFakeGoogle } from './fake-google.ts';

const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  return typeof user === 'string'
    ? { id: user, email: `${user}@example.com`, isAdmin: false }
    : null;
};

const LABELS = {
  incomeTitle: 'Entrées d’argent',
  openingBalance: 'Solde M-1',
  incomeTotal: 'Sous total entrées',
  expenseTitle: 'Dépenses',
  expenseTotal: 'Sous total CB',
  transferTitle: 'Virements sortants',
  transferTotal: 'Sous total virements',
  grandTotal: 'Total général',
};
const MONTH_NAMES: Record<string, string> = {
  '2026-10': 'Octobre 2026',
  '2026-11': 'Novembre 2026',
  '2026-12': 'Décembre 2026',
  '2027-01': 'Janvier 2027',
  '2027-02': 'Février 2027',
};

const month = (key: string, changes: Partial<ExportMonth> = {}): ExportMonth => ({
  month: key,
  title: MONTH_NAMES[key] ?? key,
  openingBalance: 100_000,
  incomes: [{ day: 5, label: 'Salaire', amount: 210_000 }],
  expenses: [
    { day: 3, label: 'Courses', amount: 7556 },
    { day: 8, label: 'Essence', amount: 6000 },
  ],
  transfers: [{ day: 9, label: 'Virement vers Livret A', amount: 20_000 }],
  ...changes,
});

const body = (months: ExportMonth[], changes: Partial<ExportBody> = {}): ExportBody => ({
  months,
  locale: 'fr',
  kind: 'ALL',
  labels: LABELS,
  overwrite: [],
  newDocumentName: 'Courant - Export Accountant',
  ...changes,
});

let app: FastifyInstance;
let google: ReturnType<typeof createFakeGoogle>;
let accountId: string;
let repository: ReturnType<typeof createInMemoryAccountant>;
let scopes: string[];

beforeEach(async () => {
  google = createFakeGoogle();
  scopes = [GOOGLE_EXPORT_SCOPE];
  const googleAccessToken: GoogleAccessToken = async (_request, scope) =>
    scopes.includes(scope) ? 'token' : null;
  repository = createInMemoryAccountant();
  app = Fastify();
  await app.register(accountantRoutes, {
    repository,
    authenticate,
    googleAccessToken,
    fetchGoogle: google.fetchGoogle,
    googleRetryDelays: [1, 1, 1],
  });
  ({ id: accountId } = await repository.createAccount(
    { id: 'ada' },
    { name: 'Courant', initialBalance: 0, openingLabel: 'Solde de départ' },
  ));
});

afterEach(async () => {
  await app.close();
});

const exportMonths = (payload: ExportBody, user = 'ada', id = accountId) =>
  app.inject({
    method: 'POST',
    url: `/api/accountant/accounts/${id}/export`,
    headers: user === '' ? {} : { 'x-user': user },
    payload,
  });

async function exported(payload: ExportBody) {
  const response = await exportMonths(payload);
  expect(response.statusCode).toBe(200);
  return response.json<ExportResult>();
}

const hasDocument = async (user = 'ada') =>
  (
    await app.inject({
      method: 'GET',
      url: `/api/accountant/accounts/${accountId}`,
      headers: { 'x-user': user },
    })
  ).json<AccountDetail>().hasExportDocument;

/** The first document created. */
const documentId = 'spreadsheet-1';

describe('export route', () => {
  it('creates a locked document with a sheet per month, as previewed', async () => {
    const result = await exported(
      body([month('2026-11'), month('2026-12', { incomes: [], expenses: [], transfers: [] })]),
    );

    expect(result).toEqual({
      url: `https://docs.google.com/spreadsheets/d/${documentId}/edit`,
      added: ['2026-11', '2026-12'],
      replaced: [],
      verified: true,
      locked: true,
    });
    expect(google.documents.get(documentId)).toMatchObject({
      title: 'Courant - Export Accountant',
      locked: true,
    });
    expect(google.contentOf(documentId)).toEqual({
      'Novembre 2026': [
        [null, '**Entrées d’argent**', null],
        [null, 'Solde M-1', 1000],
        [5, 'Salaire', 2100],
        [null, '**Sous total entrées**', '**3100**'],
        [],
        [null, '**Dépenses**', null],
        [3, 'Courses', 75.56],
        [8, 'Essence', 60],
        [null, '**Sous total CB**', '**135.56**'],
        [],
        [null, '**Virements sortants**', null],
        [9, 'Virement vers Livret A', 200],
        [null, '**Sous total virements**', '**200**'],
        [],
        ['**Total général**', null, '**2764.44**'],
      ],
      'Décembre 2026': [
        [null, '**Entrées d’argent**', null],
        [null, 'Solde M-1', 1000],
        [null, '**Sous total entrées**', '**1000**'],
        [],
        [null, '**Dépenses**', null],
        [null, '**Sous total CB**', '**0**'],
        [],
        [null, '**Virements sortants**', null],
        [null, '**Sous total virements**', '**0**'],
        [],
        ['**Total général**', null, '**1000**'],
      ],
    });
    // Each table in its own border.
    expect(google.bordersOf(documentId, 'Décembre 2026')).toEqual([
      ['tl', 't', 'tr'],
      ['l', '', 'r'],
      ['bl', 'b', 'br'],
      [],
      ['tl', 't', 'tr'],
      ['bl', 'b', 'br'],
      [],
      ['tl', 't', 'tr'],
      ['bl', 'b', 'br'],
      [],
      ['tbl', 'tb', 'tbr'],
    ]);
    expect(Object.keys(google.contentOf(documentId))).toEqual(['Décembre 2026', 'Novembre 2026']);
    expect(await hasDocument()).toBe(true);
  });

  it('adds months to the same document, the latest at the left', async () => {
    await exported(body([month('2026-11')]));
    const later = await exported(
      body([month('2027-02'), month('2026-12'), month('2027-01')], { newDocumentName: 'Ignored' }),
    );
    await exported(body([month('2026-10')]));

    expect(later).toMatchObject({
      added: ['2027-02', '2026-12', '2027-01'],
      verified: true,
      locked: true,
    });
    expect(google.documents.size).toBe(1);
    expect(Object.keys(google.contentOf(documentId))).toEqual([
      'Février 2027',
      'Janvier 2027',
      'Décembre 2026',
      'Novembre 2026',
      'Octobre 2026',
    ]);
  });

  it('exports an account shared with the user to a document of their own', async () => {
    await repository.shareAccount({ id: 'ada', email: 'ada@example.com' }, accountId, [
      'grace@example.com',
    ]);
    await exported(body([month('2026-11')]));

    expect(await hasDocument('grace')).toBe(false);
    const refused = await exportMonths(
      body([month('2026-12')], { newDocumentName: undefined }),
      'grace',
    );
    expect(refused.json()).toEqual({ code: 'DOCUMENT_MISSING' });
    const theirs = await exportMonths(body([month('2026-12')]), 'grace');

    expect(theirs.json<ExportResult>().url).toContain('spreadsheet-2');
    expect(await hasDocument('grace')).toBe(true);
    expect(Object.keys(google.contentOf(documentId))).toEqual(['Novembre 2026']);
    expect(Object.keys(google.contentOf('spreadsheet-2'))).toEqual(['Décembre 2026']);
  });

  it('asks before replacing a month, then replaces it only', async () => {
    await exported(body([month('2026-11'), month('2026-12')]));
    const writesBefore = google.calls.filter((call) => call.endsWith(':batchUpdate')).length;
    const again = body([month('2026-11', { expenses: [] }), month('2027-01')]);

    const refused = await exportMonths(again);

    expect(refused.statusCode).toBe(409);
    expect(refused.json<ExportRefusal>()).toEqual({
      code: 'MONTHS_ALREADY_EXPORTED',
      months: [{ month: '2026-11', count: 4 }],
    });
    // Neither written nor unlocked.
    expect(google.calls.filter((call) => call.endsWith(':batchUpdate'))).toHaveLength(writesBefore);
    expect(google.documents.get(documentId)?.locked).toBe(true);
    expect(Object.keys(google.contentOf(documentId))).toHaveLength(2);

    const replaced = await exported({ ...again, overwrite: ['2026-11'] });

    expect(replaced).toMatchObject({
      added: ['2027-01'],
      replaced: ['2026-11'],
      verified: true,
      locked: true,
    });
    const content = google.contentOf(documentId);
    expect(content['Novembre 2026']?.slice(4, 8)).toEqual([
      [],
      [null, '**Dépenses**', null],
      [null, '**Sous total CB**', '**0**'],
      [],
    ]);
    expect(content['Décembre 2026']).toHaveLength(15);
  });

  it('recognises renamed sheets, and never takes the title of another', async () => {
    await exported(body([month('2026-11')]));
    const document = google.documents.get(documentId);
    const [sheet] = document?.sheets ?? [];
    if (sheet !== undefined) {
      sheet.title = 'Mon mois';
    }
    document?.sheets.push({ sheetId: 7, title: 'Décembre 2026', rows: [] });

    expect((await exportMonths(body([month('2026-11')]))).json<ExportRefusal>().code).toBe(
      'MONTHS_ALREADY_EXPORTED',
    );
    expect(await exported(body([month('2026-12')]))).toMatchObject({ verified: true });
    expect(Object.keys(google.contentOf(documentId))).toEqual([
      'Décembre 2026 (2)',
      'Mon mois',
      'Décembre 2026',
    ]);
  });

  it('keeps labels as texts, never as formulas', async () => {
    await exported(
      body([month('2026-11', { expenses: [{ day: 1, label: '=1+1', amount: 100 }] })]),
    );

    expect(google.contentOf(documentId)['Novembre 2026']?.[6]).toEqual([1, '=1+1', 1]);
  });

  it('locks again a document that the user unlocked', async () => {
    await exported(body([month('2026-11')]));
    google.unlock(documentId);

    expect(await exported(body([month('2026-12')]))).toMatchObject({ locked: true });
    expect(google.documents.get(documentId)?.locked).toBe(true);
  });

  it('asks for a name again once the document is in the trash, and leaves it there', async () => {
    await exported(body([month('2026-11')]));
    google.trash(documentId);

    const refused = await exportMonths(body([month('2026-12')], { newDocumentName: undefined }));
    expect(refused.statusCode).toBe(409);
    expect(refused.json()).toEqual({ code: 'DOCUMENT_MISSING' });

    expect(await exported(body([month('2026-12')], { newDocumentName: 'Nouveau' }))).toMatchObject({
      url: 'https://docs.google.com/spreadsheets/d/spreadsheet-2/edit',
      added: ['2026-12'],
    });
    expect(Object.keys(google.contentOf(documentId))).toEqual(['Novembre 2026']);
  });

  it('asks for a name before the first export', async () => {
    const response = await exportMonths(body([month('2026-11')], { newDocumentName: undefined }));

    expect(response.json()).toEqual({ code: 'DOCUMENT_MISSING' });
    expect(google.documents.size).toBe(0);
  });

  it('locks the document again when writing fails, and writes nothing', async () => {
    await exported(body([month('2026-11')]));
    google.failures.add('write');

    const response = await exportMonths(body([month('2026-12')]));

    expect(response.statusCode).toBe(502);
    expect(response.json()).toEqual({
      code: 'EXPORT_FAILED',
      step: 'write',
      reason: 'backendError',
    });
    expect(google.documents.get(documentId)?.locked).toBe(true);
    expect(Object.keys(google.contentOf(documentId))).toEqual(['Novembre 2026']);
  });

  it('writes once Google Sheets no longer holds the document as locked', async () => {
    await exported(body([month('2026-11')]));
    google.lingerLock(3);

    const response = await exportMonths(body([month('2026-12')]));

    expect(response.statusCode).toBe(200);
    expect(Object.keys(google.contentOf(documentId))).toEqual(['Décembre 2026', 'Novembre 2026']);
    expect(google.documents.get(documentId)?.locked).toBe(true);
  });

  it('tells what Google said when it goes on refusing to write', async () => {
    await exported(body([month('2026-11')]));
    google.lingerLock(4);

    const response = await exportMonths(body([month('2026-12')]));

    expect(response.statusCode).toBe(502);
    expect(response.json()).toEqual({
      code: 'EXPORT_FAILED',
      step: 'write',
      reason: 'The caller does not have permission',
    });
    expect(google.documents.get(documentId)?.locked).toBe(true);
    expect(Object.keys(google.contentOf(documentId))).toEqual(['Novembre 2026']);
  });

  it('tells when the document could not be unlocked', async () => {
    await exported(body([month('2026-11')]));
    google.failures.add('unlock');

    const response = await exportMonths(body([month('2026-12')]));

    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({ code: 'EXPORT_FAILED', step: 'unlock' });
    expect(Object.keys(google.contentOf(documentId))).toEqual(['Novembre 2026']);
  });

  it('creates no document when Google fails, and remembers none', async () => {
    google.failures.add('create');

    const response = await exportMonths(body([month('2026-11')]));

    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({ code: 'EXPORT_FAILED', step: 'create' });
    expect(google.documents.size).toBe(0);
    expect(await hasDocument()).toBe(false);
  });

  it('tells when the document could not be locked, or checked', async () => {
    google.failures.add('lock');
    google.failures.add('read');

    expect(await exported(body([month('2026-11')]))).toMatchObject({
      added: ['2026-11'],
      verified: false,
      locked: false,
    });
    expect(await hasDocument()).toBe(true);
  });

  it('tells when the document does not hold what was sent', async () => {
    await exported(body([month('2026-11')]));
    google.failures.add('partial');

    expect(await exported(body([month('2026-12')]))).toMatchObject({
      added: ['2026-12'],
      verified: false,
    });
  });

  it('needs the permission of the user, granted and not revoked', async () => {
    scopes = [];
    const withoutScope = await exportMonths(body([month('2026-11')]));
    expect(withoutScope.statusCode).toBe(403);
    expect(withoutScope.json()).toEqual({ code: 'GOOGLE_PERMISSION_REQUIRED' });

    scopes = [GOOGLE_EXPORT_SCOPE];
    google.revokeScope();
    const revoked = await exportMonths(body([month('2026-11')]));
    expect(revoked.statusCode).toBe(403);
    expect(revoked.json()).toEqual({ code: 'GOOGLE_PERMISSION_REQUIRED' });
  });

  it('answers 401 without a user, and 404 for the account of another', async () => {
    expect((await exportMonths(body([month('2026-11')]), '')).statusCode).toBe(401);
    expect((await exportMonths(body([month('2026-11')]), 'grace')).statusCode).toBe(404);
    expect((await exportMonths(body([month('2026-11')]), 'ada', 'missing')).statusCode).toBe(404);
    expect(google.calls).toEqual([]);
  });

  it('writes the tables of the kind exported only', async () => {
    await exported(body([month('2026-11')], { kind: 'EXPENSE' }));

    const sheet = google.contentOf(documentId)['Novembre 2026'] ?? [];
    const firstCells = sheet.map(([day = null, label = null]) => day ?? label);
    expect(firstCells).toEqual([
      '**Dépenses**',
      3,
      8,
      '**Sous total CB**',
      null,
      '**Virements sortants**',
      9,
      '**Sous total virements**',
    ]);
  });

  it('refuses months given twice, or none', async () => {
    expect((await exportMonths(body([month('2026-11'), month('2026-11')]))).statusCode).toBe(400);
    expect((await exportMonths(body([]))).statusCode).toBe(400);
  });
});
