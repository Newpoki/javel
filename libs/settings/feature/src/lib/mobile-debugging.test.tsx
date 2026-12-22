import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { MobileDebugging } from './mobile-debugging.tsx';

const texts = fr.mobileDebugging;

function renderSection(answer: Response) {
  const fetchAnswer = vi.fn(async () => answer);
  vi.stubGlobal('fetch', fetchAnswer);
  renderWithI18n(
    <QueryClientProvider client={createQueryClient()}>
      <MobileDebugging />
    </QueryClientProvider>,
    { resources: { settings: fr } },
  );
  return fetchAnswer;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MobileDebugging', () => {
  it('shows the command and the QR code', async () => {
    renderSection(Response.json({ qrCode: '<svg/>' }));

    expect(await screen.findByRole('heading', { name: texts.title })).toBeInTheDocument();
    expect(screen.getByText('pnpm dev --host')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: texts.qrCode })).toHaveAttribute(
      'src',
      'data:image/svg+xml,%3Csvg%2F%3E',
    );
  });

  it('only shows the command while phones cannot reach the app', async () => {
    renderSection(Response.json({ qrCode: null }));

    expect(await screen.findByText('pnpm dev --host')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows nothing to those the server refuses', async () => {
    const fetchAnswer = renderSection(Response.json({}, { status: 403 }));

    await vi.waitFor(() => {
      expect(fetchAnswer).toHaveBeenCalled();
    });
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});
