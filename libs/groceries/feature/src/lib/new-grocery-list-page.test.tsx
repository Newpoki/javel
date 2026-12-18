import { createGroceryMocks } from '@javel/groceries-data/mocks';
import { GROCERY_LIST_NAME_MAX_LENGTH } from '@javel/groceries-utils';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderGroceriesAt } from '../testing.tsx';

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

async function openForm() {
  const mocks = createGroceryMocks();
  server.use(...mocks.handlers);
  const { router } = await renderGroceriesAt('/new');
  const name = await screen.findByRole('textbox', { name: fr.new.nameLabel });
  const submit = screen.getByRole('button', { name: fr.new.submit });
  return { mocks, router, name, submit };
}

describe('NewGroceryListPage', () => {
  it('focuses the name field on arrival', async () => {
    const { name } = await openForm();

    expect(name).toHaveFocus();
  });

  it('goes back to the lists without creating anything', async () => {
    const { mocks, router } = await openForm();

    await userEvent.click(screen.getByRole('link', { name: fr.new.back }));

    expect(
      await screen.findByRole('heading', { level: 1, name: fr.lists.title }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(mocks.lists).toEqual([]);
  });

  it('asks for a name before creating anything', async () => {
    const { mocks, name, submit } = await openForm();

    await userEvent.type(name, '   ');
    await userEvent.click(submit);

    expect(await screen.findByText(fr.new.errors.required)).toBeInTheDocument();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(mocks.lists).toEqual([]);
  });

  it('rejects names that are too long', async () => {
    const { name, submit } = await openForm();

    await userEvent.type(name, 'x'.repeat(GROCERY_LIST_NAME_MAX_LENGTH + 1));
    await userEvent.click(submit);

    expect(
      await screen.findByText(
        `Le nom ne doit pas dépasser ${String(GROCERY_LIST_NAME_MAX_LENGTH)} caractères.`,
      ),
    ).toBeInTheDocument();
  });

  it('creates the list and opens it', async () => {
    const { mocks, router, name, submit } = await openForm();

    await userEvent.type(name, '  Weekend ');
    await userEvent.click(submit);

    expect(await screen.findByRole('heading', { level: 1, name: 'Weekend' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/${mocks.lists[0]?.id ?? ''}`);
  });

  it('tells when the list could not be created', async () => {
    const { name, submit } = await openForm();
    server.use(http.post('/api/grocery-lists', () => HttpResponse.json({}, { status: 500 })));

    await userEvent.type(name, 'Weekend');
    await userEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent(fr.new.failed);
  });
});
