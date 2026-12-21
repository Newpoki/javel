import { createAccountantMocks, mockAccount, mockTag } from '@javel/accountant-data/mocks';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import { renderAccountantAt } from '../testing.tsx';

const USER = { id: 'mock-user' };
const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

async function renderTags() {
  const { handlers, accountant } = createAccountantMocks({
    accounts: [mockAccount(), mockAccount({ id: 'savings', name: 'Épargne' })],
    tags: [
      mockTag(),
      mockTag({ id: 'work', name: 'Travail', color: 'BLUE' }),
      mockTag({ id: 'saving', name: 'Épargne', accountId: 'savings' }),
    ],
  });
  server.use(...handlers);
  const stamp = { kind: 'EXPENSE', label: 'Timbres', amount: 100, date: '2026-12-20' } as const;
  await accountant.addTransaction(USER, 'current', { ...stamp, tags: [{ id: 'post' }] });
  await accountant.addTransaction(USER, 'current', { ...stamp, tags: [{ id: 'post' }] });
  const router = renderAccountantAt('/accounts/current/tags');
  return { accountant, router };
}

describe('TagsPage', () => {
  it('is reached from the options of the account, which owns its tags', async () => {
    const { router } = await renderTags();
    await router.navigate({ to: '/accounts/$accountId', params: { accountId: 'current' } });

    await userEvent.click(await screen.findByRole('button', { name: 'Options du compte' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Tags' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Tags' })).toBeVisible();
    expect(screen.queryByText('Épargne')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Retour au compte Compte courant' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Compte courant' })).toBeVisible();
  });

  it('lists the tags with how many transactions have them', async () => {
    await renderTags();

    const rows = await screen.findAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'PosteUtilisé par 2 opérations',
      'TravailUtilisé par 0 opération',
    ]);
  });

  it('creates a tag, whose name must be new', async () => {
    const { accountant } = await renderTags();

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter un tag' }));
    const name = await screen.findByRole('textbox', { name: 'Nom' });
    const submit = screen.getByRole('button', { name: 'Créer le tag' });
    await userEvent.type(name, 'poste');
    expect(screen.getByText('Un tag de ce compte porte déjà ce nom.')).toBeInTheDocument();
    expect(submit).toBeDisabled();
    await userEvent.clear(name);
    await userEvent.type(name, 'Loisirs et sorties du week-end');
    expect(name).toHaveValue('Loisirs et sorties d');
    await userEvent.clear(name);
    await userEvent.type(name, 'Loisirs');
    await userEvent.click(screen.getByRole('radio', { name: 'Rose' }));
    await userEvent.click(submit);

    expect(await screen.findByText('Loisirs')).toBeInTheDocument();
    expect((await accountant.listTags(USER, 'current')) ?? []).toMatchObject([
      { name: 'Loisirs', color: 'PINK' },
      {},
      {},
    ]);
  });

  it('previews a tag of any colour before creating it', async () => {
    const { accountant } = await renderTags();

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter un tag' }));
    const preview = await screen.findByRole('figure', { name: 'Aperçu' });
    await userEvent.type(screen.getByRole('textbox', { name: 'Nom' }), 'Loisirs');
    expect(within(preview).getByText('Loisirs')).toBeInTheDocument();

    const custom = screen.getByRole('button', { name: 'Couleur personnalisée' });
    await userEvent.click(custom);
    const code = await screen.findByRole('textbox', { name: 'Code de la couleur' });
    await userEvent.clear(code);
    await userEvent.type(code, '#1e3a8a');
    await userEvent.keyboard('{Escape}');

    expect(custom).toHaveAttribute('aria-pressed', 'true');
    expect(within(preview).getByText('Loisirs')).toHaveStyle({
      backgroundColor: '#1e3a8a',
      color: '#ffffff',
    });
    await userEvent.click(screen.getByRole('button', { name: 'Créer le tag' }));
    expect(await screen.findByText('Loisirs')).toBeInTheDocument();
    expect(((await accountant.listTags(USER, 'current')) ?? [])[0]).toMatchObject({
      color: '#1e3a8a',
    });
  });

  it('renames a tag, then deletes it from its transactions', async () => {
    const { accountant } = await renderTags();

    await userEvent.click(await screen.findByRole('button', { name: 'Options du tag Poste' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const name = await screen.findByRole('textbox', { name: 'Nom' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Courrier');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await userEvent.click(await screen.findByRole('button', { name: 'Options du tag Courrier' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Il sera retiré des 2 opérations qui le portent.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await vi.waitFor(() => {
      expect(screen.queryByText('Courrier')).not.toBeInTheDocument();
    });
    const account = await accountant.getAccount(USER, 'current');
    expect(account?.transactions.map(({ tags }) => tags)).toEqual([[], []]);
  });
});
