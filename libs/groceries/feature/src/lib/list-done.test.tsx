import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { throwConfetti } from '@javel/shared-ui/lib/confetti';
import { render, screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { ListDone } from './list-done.tsx';

function renderDone(celebrate: boolean) {
  return render(
    <I18nProvider i18n={createTestI18n({ groceries: fr })}>
      <ListDone celebrate={celebrate} />
    </I18nProvider>,
  );
}

describe('ListDone', () => {
  beforeEach(() => {
    vi.mocked(throwConfetti).mockClear();
  });

  it('only shows the message for a list finished earlier', () => {
    renderDone(false);

    expect(screen.getByRole('heading', { level: 2, name: fr.list.done.title })).toBeInTheDocument();
    expect(throwConfetti).not.toHaveBeenCalled();
  });

  it('throws confetti for a list finished just now, until it leaves the page', () => {
    const { unmount } = renderDone(true);

    expect(throwConfetti).toHaveBeenCalledOnce();

    unmount();
    expect(vi.mocked(throwConfetti).mock.results[0]?.value).toHaveBeenCalledOnce();
  });
});
