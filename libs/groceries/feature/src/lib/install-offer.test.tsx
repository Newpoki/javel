import { createGroceryMocks } from '@javel/groceries-data/mocks';
import { screen } from '@testing-library/react';
import { setupServer } from 'msw/node';

import { renderGroceriesAt } from '../testing.tsx';

const server = setupServer(...createGroceryMocks().handlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(() => {
  server.close();
});

it('offers to install the application on an iPhone, from the lists', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
  );
  await renderGroceriesAt('/');

  expect(await screen.findByRole('dialog', { name: 'Installez Groceries' })).toBeInTheDocument();
});
