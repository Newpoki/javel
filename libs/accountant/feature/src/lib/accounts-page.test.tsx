import { createAccountantMocks, mockAccount, mockOpening } from '@javel/accountant-data/mocks';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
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
});
afterAll(() => {
  server.close();
});

describe('AccountsPage', () => {
  it('offers to install the application on an iPhone', async () => {
    const userAgent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
      );
    server.use(...createAccountantMocks().handlers);
    renderAccountantAt('/');

    expect(await screen.findByRole('dialog', { name: 'Installez Accountant' })).toBeInTheDocument();
    userAgent.mockRestore();
  });

  it('lists the accounts with their holder and balance, leading to each', async () => {
    const { handlers } = createAccountantMocks({
      accounts: [
        mockAccount({
          transactions: [
            mockOpening(10_000),
            {
              id: 'salary',
              kind: 'INCOME',
              label: 'Salaire',
              amount: 200_000,
              currency: 'EUR',
              transferAccount: null,
              recurrenceId: null,
              opening: false,
              debitedAt: null,
              cardPayment: null,
              tags: [],
              createdBy: null,
              createdAt: '2026-12-01T10:00:00.000Z',
              date: '2026-12-28',
            },
          ],
        }),
      ],
    });
    server.use(...handlers);
    const router = renderAccountantAt('/');

    const link = await screen.findByRole('link', { name: 'Compte courant' });
    expect(screen.getByText('Titulaire : Ada Lovelace')).toBeInTheDocument();
    // The salary to come this month is already counted.
    expect(screen.getByText(/^2\s100,00\s€$/u)).toBeInTheDocument();
    await userEvent.click(link);

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/accounts/current');
    });
  });

  it('creates an account, its starting balance being optional and maybe negative', async () => {
    const { handlers, accountant } = createAccountantMocks();
    server.use(...handlers);
    renderAccountantAt('/accounts');

    expect(await screen.findByText('Aucun compte')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter un compte' }));
    const submit = await screen.findByRole('button', { name: 'Créer le compte' });
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom' }), 'Livret A');
    expect(submit).toBeEnabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Solde de départ' }), '-12,5');
    await userEvent.click(submit);

    expect(await screen.findByRole('link', { name: 'Livret A' })).toBeInTheDocument();
    expect(await accountant.listAccounts({ id: 'mock-user' }, '2026-12-20')).toMatchObject([
      { name: 'Livret A', balance: -1250 },
    ]);
    const [account] = await accountant.listAccounts({ id: 'mock-user' }, '2026-12-20');
    expect(
      (await accountant.getAccount({ id: 'mock-user' }, account?.id ?? ''))?.transactions,
    ).toMatchObject([
      {
        kind: 'EXPENSE',
        label: 'Solde de départ',
        amount: 1250,
        date: '2026-12-20',
        opening: true,
      },
    ]);
  });
});
