import {
  createAccountantMocks,
  mockAccount,
  mockGuest,
  mockHolder,
  mockOpening,
  mockTag,
} from '@javel/accountant-data/mocks';
import type { MockGoogleOptions } from '@javel/accountant-data/mocks';
import type { Transaction } from '@javel/accountant-utils';
import { authHandlers } from '@javel/auth-data/mocks';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { renderAccountantAt } from '../testing.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 20, 12) });
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
afterAll(() => {
  server.close();
});

const transaction = (changes: Partial<Transaction>): Transaction => ({
  id: 'stamps',
  kind: 'EXPENSE',
  label: 'Timbres',
  amount: 7556,
  currency: 'EUR',
  transferAccount: null,
  recurrenceId: null,
  opening: false,
  debitedAt: null,
  cardPayment: null,
  tags: [],
  createdBy: mockHolder,
  createdAt: '2026-12-01T10:00:00.000Z',
  date: '2026-12-10',
  ...changes,
});

const TRANSACTIONS = [
  transaction({ id: 'gift', label: 'Cadeaux', amount: 3000, date: '2026-12-23' }),
  transaction({
    id: 'salary',
    kind: 'INCOME',
    label: 'Salaire',
    amount: 210_000,
    date: '2026-12-05',
  }),
  transaction({
    id: 'post',
    tags: [{ id: 'post', name: 'Poste', color: 'RED' }],
  }),
  transaction({ id: 'old', label: 'Ancien', amount: 500, date: '2026-11-02' }),
];

function renderExport({
  path = '/accounts/current',
  hasExportDocument = false,
  google = {},
}: { path?: string; hasExportDocument?: boolean; google?: MockGoogleOptions } = {}) {
  const mocks = createAccountantMocks({
    accounts: [
      mockAccount({
        transactions: [...TRANSACTIONS, mockOpening(10_000)],
        hasExportDocument,
      }),
    ],
    tags: [mockTag()],
    google,
  });
  server.use(...mocks.handlers, ...authHandlers);
  renderAccountantAt(path);
  return mocks;
}

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });

/** Opens the export from the options of the account. */
async function openExport(events: ReturnType<typeof user>) {
  await events.click(await screen.findByRole('button', { name: 'Options du compte' }));
  await events.click(await screen.findByRole('button', { name: 'Exporter' }));
}

async function openPreview(events = user()) {
  await openExport(events);
  const drawer = await screen.findByRole('dialog', { name: 'Exporter vers Google Sheets' });
  await events.click(within(drawer).getByRole('button', { name: 'Voir l’aperçu' }));
  return screen.findByRole('dialog', { name: 'Aperçu de l’export' });
}

/** The cells of the rows of the table previewed. */
const rowsOf = (preview: HTMLElement) =>
  within(preview)
    .getAllByRole('row')
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent.replaceAll(/\s/gu, ' ')),
    );

describe('ExportSheet', () => {
  it('is offered among the options of the account, between editing and deleting', async () => {
    renderExport();
    await user().click(await screen.findByRole('button', { name: 'Options du compte' }));

    const menu = await screen.findByRole('dialog', { name: 'Options du compte' });
    expect(
      within(menu)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Modifier', 'Partager', 'Exporter', 'Supprimer']);
  });

  it('opens from the other pages of the account too', async () => {
    const { handlers } = createAccountantMocks({ accounts: [mockAccount()] });
    server.use(...handlers, ...authHandlers);
    renderAccountantAt('/accounts/current/tags');

    await user().click(await screen.findByRole('button', { name: 'Options du compte' }));
    await user().click(await screen.findByRole('button', { name: 'Exporter' }));

    expect(await screen.findByRole('textbox', { name: 'Nom du document' })).toBeInTheDocument();
  });

  it('names the document of a guest after the holder of the account', async () => {
    const mocks = createAccountantMocks({
      accounts: [mockAccount({ holder: mockGuest })],
      shares: [{ accountId: 'current', email: 'ada@example.com' }],
    });
    server.use(...mocks.handlers, ...authHandlers);
    renderAccountantAt('/accounts/current');
    await openExport(user());

    const drawer = await screen.findByRole('dialog', { name: 'Exporter vers Google Sheets' });
    expect(within(drawer).getByLabelText('Nom du document')).toHaveValue(
      'Compte courant - Export Accountant (Compte de Grace Hopper)',
    );
  });

  it('previews the current month, then creates a document named after the account', async () => {
    const { exports } = renderExport();
    const events = user();
    await openExport(events);
    const drawer = await screen.findByRole('dialog', { name: 'Exporter vers Google Sheets' });

    expect(within(drawer).getByRole('button', { name: 'Tout', pressed: true })).toBeInTheDocument();
    expect(within(drawer).getByLabelText('Nom du document')).toHaveValue(
      'Compte courant - Export Accountant',
    );
    await events.click(within(drawer).getByRole('button', { name: 'Voir l’aperçu' }));
    const preview = await screen.findByRole('dialog', { name: 'Aperçu de l’export' });

    expect(
      within(preview).getByText('3 opérations sur 1 mois. Dont 1 à venir.'),
    ).toBeInTheDocument();
    const sheet = within(preview).getByRole('region', { name: 'Décembre 2026' });
    expect(
      within(sheet)
        .getAllByRole('table')
        .map((table) => table.querySelector('caption')?.textContent ?? null),
    ).toEqual(['Entrées d’argent', 'Dépenses', 'Virements sortants', null]);
    expect(rowsOf(preview)).toEqual([
      ['', 'Solde M-1', '95,00 €'],
      ['5', 'Salaire', '2 100,00 €'],
      ['', 'Sous total entrées', '2 195,00 €'],
      ['10', 'Timbres', '75,56 €'],
      ['23', 'Cadeaux', '30,00 €'],
      ['', 'Sous total CB', '105,56 €'],
      ['', 'Sous total virements', '0,00 €'],
      ['Total général', '', '2 089,44 €'],
    ]);
    expect(
      within(preview).getByText(/Un document « Compte courant - Export Accountant » sera créé/u),
    ).toBeInTheDocument();

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));

    const done = await screen.findByRole('dialog', { name: 'Export terminé' });
    expect(within(done).getByText('Mois ajouté : Décembre 2026.')).toBeInTheDocument();
    expect(within(done).getByRole('link', { name: 'Ouvrir dans Google Sheets' })).toHaveAttribute(
      'href',
      'https://docs.google.com/spreadsheets/d/document-of-current/edit',
    );
    expect(exports).toEqual([
      {
        months: [
          {
            month: '2026-12',
            title: 'Décembre 2026',
            openingBalance: 9500,
            incomes: [{ day: 5, label: 'Salaire', amount: 210_000 }],
            expenses: [
              { day: 10, label: 'Timbres', amount: 7556 },
              { day: 23, label: 'Cadeaux', amount: 3000 },
            ],
            transfers: [],
          },
        ],
        locale: 'fr',
        kind: 'ALL',
        labels: {
          incomeTitle: 'Entrées d’argent',
          openingBalance: 'Solde M-1',
          incomeTotal: 'Sous total entrées',
          expenseTitle: 'Dépenses',
          expenseTotal: 'Sous total CB',
          transferTitle: 'Virements sortants',
          transferTotal: 'Sous total virements',
          grandTotal: 'Total général',
        },
        overwrite: [],
        newDocumentName: 'Compte courant - Export Accountant',
      },
    ]);
  });

  it('exports its own filters and period, and tells what the months leave out', async () => {
    const { exports } = renderExport({ hasExportDocument: true });
    const events = user();
    await openExport(events);
    const drawer = await screen.findByRole('dialog', { name: 'Exporter vers Google Sheets' });

    expect(within(drawer).queryByLabelText('Nom du document')).not.toBeInTheDocument();
    await events.click(within(drawer).getByRole('button', { name: '3 mois' }));
    await events.click(within(drawer).getByRole('button', { name: 'Dépenses' }));
    await events.click(within(drawer).getByRole('button', { name: 'Voir l’aperçu' }));
    const preview = await screen.findByRole('dialog', { name: 'Aperçu de l’export' });

    expect(within(preview).getByText(/^2 opérations sur 4 mois\.$/u)).toBeInTheDocument();
    expect(
      within(preview).getByText(/2 opérations de ces mois ne sont pas dans l’export/u),
    ).toBeInTheDocument();
    expect(
      within(within(preview).getByRole('group', { name: 'Mois exportés' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Décembre 2026', 'Novembre 2026', 'Octobre 2026', 'Septembre 2026']);
    await events.click(within(preview).getByRole('button', { name: 'Novembre 2026' }));
    expect(rowsOf(preview)).toEqual([
      ['2', 'Ancien', '5,00 €'],
      ['', 'Sous total CB', '5,00 €'],
      ['', 'Sous total virements', '0,00 €'],
    ]);

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));

    await screen.findByRole('dialog', { name: 'Export terminé' });
    expect(exports[0]?.months.map(({ month }) => month)).toEqual([
      '2026-12',
      '2026-11',
      '2026-10',
      '2026-09',
    ]);
    expect(exports[0]?.newDocumentName).toBeUndefined();
  });

  it('asks before replacing a month already exported', async () => {
    const { exports } = renderExport({
      hasExportDocument: true,
      google: { documents: { current: { '2026-12': 4 } } },
    });
    const events = user();
    const preview = await openPreview(events);
    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));

    const confirm = await screen.findByRole('alertdialog', {
      name: 'Remplacer un mois déjà exporté ?',
    });
    expect(confirm).toHaveTextContent(
      'Décembre 2026 : 4 opération(s) dans le document, 3 dans cet export',
    );
    expect(within(confirm).getByText(/moins d’opérations qu’avant/u)).toBeInTheDocument();

    await events.click(within(confirm).getByRole('button', { name: 'Annuler' }));
    expect(exports).toEqual([]);
    expect(screen.getByRole('dialog', { name: 'Aperçu de l’export' })).toBeInTheDocument();

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));
    await events.click(await screen.findByRole('button', { name: 'Remplacer' }));

    const done = await screen.findByRole('dialog', { name: 'Export terminé' });
    expect(within(done).getByText('Mois remplacé : Décembre 2026.')).toBeInTheDocument();
    expect(exports[0]?.overwrite).toEqual(['2026-12']);
  });

  it('sends the user to Google for access, keeping what they chose', async () => {
    const assign = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', {
      origin: window.location.origin,
      href: window.location.href,
      assign,
    });
    renderExport({ google: { granted: false } });
    const events = user();
    const preview = await openPreview(events);

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));

    expect(
      await within(preview).findByRole('button', { name: 'Redirection vers Google…' }),
    ).toBeDisabled();
    const url = new URL(assign.mock.calls[0]?.[0] ?? '');
    expect(url.pathname).toBe('/accounts/current');
    expect(JSON.parse(url.searchParams.get('export') ?? '')).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
      kind: 'ALL',
      tagIds: [],
      documentName: 'Compte courant - Export Accountant',
    });
  });

  it('opens the preview again when the user comes back from Google', async () => {
    const choices = {
      from: '2026-11-01',
      to: '2026-11-30',
      kind: 'ALL',
      tagIds: [],
      documentName: 'Archive',
    };
    const { exports } = renderExport({
      path: `/accounts/current?export=${encodeURIComponent(JSON.stringify(choices))}`,
    });
    const events = user();

    const preview = await screen.findByRole('dialog', { name: 'Aperçu de l’export' });
    expect(within(preview).getByText(/Accès à Google Drive accordé/u)).toBeInTheDocument();
    expect(within(preview).getByRole('region', { name: 'Novembre 2026' })).toBeInTheDocument();

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));
    await screen.findByRole('dialog', { name: 'Export terminé' });
    expect(exports[0]?.newDocumentName).toBe('Archive');
  });

  it('tells when the user refused access on Google', async () => {
    const choices = { from: '2026-12-01', to: '2026-12-31', kind: 'ALL', tagIds: [] };
    renderExport({
      path: `/accounts/current?export=${encodeURIComponent(JSON.stringify(choices))}&error=access_denied`,
    });

    const preview = await screen.findByRole('dialog', { name: 'Aperçu de l’export' });
    expect(within(preview).getByText(/Google n’a pas donné l’accès/u)).toBeInTheDocument();
  });

  it('asks for a name again when the document was deleted', async () => {
    const mocks = renderExport({ hasExportDocument: true });
    server.use(
      http.post(
        '/api/accountant/accounts/:accountId/export',
        () => HttpResponse.json({ code: 'DOCUMENT_MISSING' }, { status: 409 }),
        { once: true },
      ),
    );
    const events = user();
    const preview = await openPreview(events);

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));

    const drawer = await screen.findByRole('dialog', { name: 'Exporter vers Google Sheets' });
    expect(within(drawer).getByText(/introuvable ou dans la corbeille/u)).toBeInTheDocument();
    const name = within(drawer).getByLabelText('Nom du document');
    await events.clear(name);
    expect(within(drawer).getByRole('button', { name: 'Voir l’aperçu' })).toBeDisabled();
    await events.type(name, 'Archive 2');
    await events.click(within(drawer).getByRole('button', { name: 'Voir l’aperçu' }));
    await events.click(
      within(await screen.findByRole('dialog', { name: 'Aperçu de l’export' })).getByRole(
        'button',
        { name: 'Exporter' },
      ),
    );

    await screen.findByRole('dialog', { name: 'Export terminé' });
    expect(mocks.exports[0]?.newDocumentName).toBe('Archive 2');
  });

  it('keeps the preview when the export fails', async () => {
    renderExport();
    server.use(
      http.post('/api/accountant/accounts/:accountId/export', () =>
        HttpResponse.json({ code: 'EXPORT_FAILED' }, { status: 502 }),
      ),
    );
    const events = user();
    const preview = await openPreview(events);

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));

    expect(await screen.findByText(/L’export a échoué/u)).toBeInTheDocument();
    expect(within(preview).getByRole('button', { name: 'Exporter' })).toBeEnabled();
  });

  it('tells what Google refused', async () => {
    renderExport();
    server.use(
      http.post('/api/accountant/accounts/:accountId/export', () =>
        HttpResponse.json(
          { code: 'EXPORT_FAILED', step: 'write', reason: 'The caller does not have permission' },
          { status: 502 },
        ),
      ),
    );
    const events = user();
    const preview = await openPreview(events);

    await events.click(within(preview).getByRole('button', { name: 'Exporter' }));

    expect(
      await screen.findByText('Google a refusé d’écrire dans le document : rien n’a été exporté.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Réponse de Google : « The caller does not have permission »'),
    ).toBeInTheDocument();
  });
});
