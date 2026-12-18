import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { AboutPage } from './about-page.tsx';

const play = vi.fn<() => Promise<void>>();

beforeEach(() => {
  // jsdom does not play videos.
  play.mockReset().mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AboutPage', () => {
  it('presents the owner in French', () => {
    renderWithI18n(<AboutPage />, { resources: { portfolioAbout: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.heading })).toBeInTheDocument();
    expect(screen.getByText(fr.whoAmI.content)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: fr.portraitAlt })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'O’clock' })).toHaveAttribute(
      'href',
      'https://oclock.io/',
    );
    expect(screen.getByText(fr.stack.stateManagement)).toBeInTheDocument();
  });

  it('presents the owner in English', () => {
    renderWithI18n(<AboutPage />, { resources: { portfolioAbout: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.heading })).toBeInTheDocument();
  });

  it('plays the video by itself, unless the visitor asked for less motion', () => {
    const { unmount } = renderWithI18n(<AboutPage />, { resources: { portfolioAbout: fr } });
    expect(play).toHaveBeenCalledTimes(1);
    unmount();
    play.mockClear();

    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    renderWithI18n(<AboutPage />, { resources: { portfolioAbout: fr } });
    expect(play).not.toHaveBeenCalled();
  });
});
