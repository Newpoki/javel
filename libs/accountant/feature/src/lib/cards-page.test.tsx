import { createAccountantMocks, mockAccount } from '@javel/accountant-data/mocks';
import type { CardBody } from '@javel/accountant-utils';
import { MockEventSource } from '@javel/shared-data/mocks';
import { act, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import { renderAccountantAt } from '../testing.tsx';

const USER = { id: 'mock-user', email: 'ada@example.com' };
const LCL: CardBody = { skin: 'lcl-classic', holderName: 'Ada Lovelace', lastDigits: '012' };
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

async function renderCards(cards: CardBody[] = []) {
  const { handlers, accountant } = createAccountantMocks({ accounts: [mockAccount()] });
  server.use(...handlers);
  for (const card of cards) {
    // oxlint-disable-next-line no-await-in-loop -- kept in memory, in this order.
    await accountant.createCard(USER, 'current', card, `hash-of-${card.lastDigits}`);
  }
  renderAccountantAt('/accounts/current/cards');
  return accountant;
}

describe('CardsPage', () => {
  it('shows every card of the account', async () => {
    await renderCards([LCL, { ...LCL, skin: 'revolut', lastDigits: '987' }]);

    const list = await screen.findByRole('list', { name: 'Cartes' });
    expect(within(list).getAllByRole('img')).toHaveLength(2);
    expect(
      within(list).getByRole('img', { name: 'LCL Classic, carte finissant par 012' }),
    ).toBeInTheDocument();
    expect(
      within(list).getByRole('img', { name: 'Revolut, carte finissant par 987' }),
    ).toBeInTheDocument();
    expect(within(list).getAllByText('Aucun paiement reçu')).toHaveLength(2);
  });

  it('adds a card previewed as it is filled in, then tells how to set the phone up', async () => {
    const user = userEvent.setup();
    const accountant = await renderCards();

    expect(await screen.findByText('Aucune carte')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ajouter une carte' }));
    const submit = await screen.findByRole('button', { name: 'Ajouter la carte' });
    expect(screen.getByRole('textbox', { name: 'Titulaire' })).toHaveValue('Ada Lovelace');
    expect(submit).toBeDisabled();
    expect(screen.getByText(/Réservé à l’iPhone/u)).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: '3 derniers chiffres' }), '0a124');
    await user.click(screen.getByRole('radio', { name: 'Caisse d’Épargne Platinum' }));
    expect(
      within(screen.getByRole('figure', { name: 'Aperçu' })).getByRole('img'),
    ).toHaveAccessibleName('Caisse d’Épargne Platinum, carte finissant par 012');
    await user.click(submit);

    expect(await screen.findByRole('link', { name: 'Installer sur l’iPhone' })).toBeInTheDocument();
    const cards = (await accountant.listCards(USER, 'current')) ?? [];
    expect(cards).toMatchObject([
      { skin: 'caisse-epargne-platinum', holderName: 'Ada Lovelace', lastDigits: '012' },
    ]);
    await user.click(screen.getByRole('button', { name: /^Copier\s: Jeton de la carte$/u }));
    expect(await navigator.clipboard.readText()).toBe(`Bearer token-of-${cards[0]?.id ?? ''}`);

    await user.click(screen.getByRole('button', { name: 'J’ai terminé' }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('textbox', { name: 'Jeton de la carte' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('list', { name: 'Cartes' })).toBeInTheDocument();
  });

  it('changes what a card looks like, then deletes it', async () => {
    const accountant = await renderCards([LCL]);

    await userEvent.click(await screen.findByRole('button', { name: 'Options de la carte X012' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    await userEvent.click(await screen.findByRole('radio', { name: 'Carte bleue' }));
    expect(screen.queryByText(/Réservé à l’iPhone/u)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(
      await screen.findByRole('img', { name: 'Carte bleue, carte finissant par 012' }),
    ).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Options de la carte X012' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByText('Aucune carte')).toBeInTheDocument();
    expect(await accountant.listCards(USER, 'current')).toEqual([]);
  });

  it('follows the payments that the phone adds', async () => {
    const accountant = await renderCards([LCL]);
    expect(await screen.findByText('Aucun paiement reçu')).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(MockEventSource.connections.size).toBe(1);
    });

    const [card] = (await accountant.listCards(USER, 'current')) ?? [];
    await accountant.addTransaction(
      USER,
      'current',
      { kind: 'EXPENSE', label: 'Monoprix', amount: 1234, date: '2026-12-20', tags: [] },
      card?.id,
    );
    act(() => {
      MockEventSource.send({ accountId: 'current' });
    });

    expect(await screen.findByText(/^Dernier paiement reçu le/u)).toBeInTheDocument();
  });
});
