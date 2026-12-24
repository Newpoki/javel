import { createAccountantMocks, mockAccount } from '@javel/accountant-data/mocks';
import { MockEventSource } from '@javel/shared-data/mocks';
import { localDay } from '@javel/shared-utils/days';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import { renderAccountantAt } from '../testing.tsx';

const USER = { id: 'mock-user', email: 'ada@example.com' };
const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  vi.stubGlobal('EventSource', MockEventSource);
});
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllGlobals();
});
afterAll(() => {
  server.close();
});

describe('CardPaymentOrigin', () => {
  it('tells the transactions that a phone added, and from which card', async () => {
    const { handlers, accountant } = createAccountantMocks({ accounts: [mockAccount()] });
    server.use(...handlers);
    const card = await accountant.createCard(
      USER,
      'current',
      { skin: 'lcl-classic', holderName: 'Ada Lovelace', lastDigits: '012' },
      'hash',
    );
    const expense = { kind: 'EXPENSE' as const, amount: 1234, date: localDay(new Date()) };
    await accountant.addTransaction(USER, 'current', { ...expense, label: 'Loyer', tags: [] });
    await accountant.addTransaction(
      USER,
      'current',
      { ...expense, label: 'Monoprix', tags: [] },
      card?.id,
    );
    renderAccountantAt('/accounts/current?view=operations');

    const paid = await screen.findByRole('button', { name: /Monoprix/u });
    expect(paid).toHaveTextContent('Apple Pay · LCL Classic X012');
    expect(screen.getByRole('button', { name: /Loyer/u })).not.toHaveTextContent('Apple Pay');

    await userEvent.click(paid);
    const form = await screen.findByRole('dialog');
    expect(within(form).getByText('Ajoutée automatiquement par un iPhone.')).toBeInTheDocument();
    expect(within(form).getByText('Apple Pay · LCL Classic X012')).toBeInTheDocument();
  });
});
