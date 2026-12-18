import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { render, screen } from '@testing-library/react';
import { create as createConfetti } from 'canvas-confetti';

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
    vi.mocked(createConfetti).mockClear();
  });

  it('only shows the message for a list finished earlier', () => {
    renderDone(false);

    expect(screen.getByRole('heading', { level: 2, name: fr.list.done.title })).toBeInTheDocument();
    expect(createConfetti).not.toHaveBeenCalled();
  });

  it('throws confetti for a list finished just now, unless animations are to be reduced', () => {
    const { unmount } = renderDone(true);

    expect(createConfetti).toHaveBeenCalledExactlyOnceWith(
      undefined,
      expect.objectContaining({ disableForReducedMotion: true }),
    );
    const fire: unknown = vi.mocked(createConfetti).mock.results[0]?.value;
    expect(fire).toHaveBeenCalled();

    unmount();
    expect(fire).toHaveProperty('reset.mock.calls.length', 1);
  });
});
