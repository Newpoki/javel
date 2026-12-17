import { createGroceryMocks, mockGroceryList } from '@javel/groceries-data/mocks';
import { screen } from '@testing-library/react';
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

describe('grocery routes', () => {
  it('shows a list by its id', async () => {
    server.use(...createGroceryMocks({ lists: [mockGroceryList({ name: 'Weekend' })] }).handlers);

    await renderGroceriesAt('/groceries/list-1');

    expect(await screen.findByRole('heading', { level: 1, name: 'Weekend' })).toBeInTheDocument();
  });

  it('tells when a list does not exist or is not the user’s', async () => {
    server.use(...createGroceryMocks().handlers);

    await renderGroceriesAt('/groceries/someone-else');

    expect(
      await screen.findByRole('heading', { level: 1, name: fr.notFound.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: fr.notFound.back })).toHaveAttribute(
      'href',
      '/groceries',
    );
  });
});
