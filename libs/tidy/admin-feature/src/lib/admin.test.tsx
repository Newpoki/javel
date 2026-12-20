import { createTidyMocks } from '@javel/tidy-data/mocks';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { renderAdminAt } from '../testing.tsx';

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

function mockCatalog() {
  const { handlers, tidy } = createTidyMocks();
  server.use(...handlers);
  return tidy;
}

const click = async (name: string) => {
  await userEvent.click(await screen.findByRole('button', { name }));
};
const fill = async (name: string, text: string) => {
  const field = screen.getByRole('textbox', { name });
  await userEvent.clear(field);
  await userEvent.type(field, text);
};
const confirm = async () => {
  await userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }),
  );
};

describe('admin panel', () => {
  it('shows its skeleton while the catalogue loads', async () => {
    server.use(
      http.get('/api/tidy/catalog', async () => {
        await delay(1500);
        return HttpResponse.json({ roomTypes: [], taskPresets: [] });
      }),
    );
    renderAdminAt('/admin');

    await waitFor(() => {
      expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    });
  });

  it('adds a room, named in both languages', async () => {
    mockCatalog();
    renderAdminAt('/admin');
    await click('Nouvelle pièce');
    await screen.findByRole('dialog', { name: 'Nouvelle pièce' });
    await fill('Nom en français', 'Véranda');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    await fill('Nom en anglais', 'Conservatory');
    await click('Enregistrer');

    expect(await screen.findByRole('button', { name: 'Véranda' })).toBeInTheDocument();
  });

  it('names the tasks that keep a room from being deleted', async () => {
    mockCatalog();
    renderAdminAt('/admin/rooms');
    await click('Garage');
    await click('Supprimer la pièce');
    await confirm();

    expect(await screen.findByRole('alert')).toHaveTextContent('Laver la voiture');
  });

  it('keeps the custom room', async () => {
    mockCatalog();
    renderAdminAt('/admin/rooms');
    await click('Personnalisée');

    expect(await screen.findByRole('dialog', { name: 'Modifier la pièce' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Supprimer la pièce' })).toBeNull();
  });

  it('adds a task to several rooms', async () => {
    const tidy = mockCatalog();
    renderAdminAt('/admin/tasks');
    await click('Nouvelle tâche');
    await screen.findByRole('dialog', { name: 'Nouvelle tâche' });
    await fill('Nom en français', 'Vider la poubelle');
    await fill('Nom en anglais', 'Take out trash');
    await fill('Nombre', '2');
    const difficulty = screen.getByRole('slider', { name: 'Difficulté par défaut' });
    expect(difficulty).toHaveAttribute('aria-valuetext', 'Moyen');
    difficulty.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    await userEvent.click(screen.getByRole('combobox', { name: 'Pièces' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Cuisine' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Garage' }));
    await userEvent.keyboard('{Escape}');
    await click('Enregistrer');

    expect(await screen.findByRole('button', { name: 'Vider la poubelle' })).toBeInTheDocument();
    const { taskPresets } = await tidy.getCatalog();
    expect(taskPresets.at(-1)).toMatchObject({
      name: { fr: 'Vider la poubelle', en: 'Take out trash' },
      frequency: { every: 2, unit: 'WEEK' },
      difficulty: 'HARD',
      roomTypeIds: ['kitchen', 'garage'],
    });
  });

  it('changes the default difficulty of a task', async () => {
    const tidy = mockCatalog();
    renderAdminAt('/admin/tasks');
    await click('Nettoyer le four');
    (await screen.findByRole('slider', { name: 'Difficulté par défaut' })).focus();
    await userEvent.keyboard('{Home}');
    await click('Enregistrer');

    await waitFor(async () => {
      const { taskPresets } = await tidy.getCatalog();
      expect(taskPresets.find(({ id }) => id === 'clean-oven')?.difficulty).toBe('EASY');
    });
  });

  it('finds a task, then deletes it', async () => {
    mockCatalog();
    renderAdminAt('/admin/tasks');
    await userEvent.type(
      await screen.findByRole('searchbox', { name: 'Rechercher une tâche' }),
      'VOITURE',
    );
    expect(screen.queryByRole('button', { name: 'Nettoyer le four' })).toBeNull();
    await click('Laver la voiture');
    await click('Supprimer la tâche');
    await confirm();

    expect(await screen.findByText('Aucune tâche ne correspond.')).toBeInTheDocument();
  });
});
