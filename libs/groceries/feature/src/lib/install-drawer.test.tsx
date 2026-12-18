import { createGroceryMocks } from '@javel/groceries-data/mocks';
import { act, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderGroceriesAt } from '../testing.tsx';
import { canOfferInstall, captureInstallPrompt, findInstallMethod } from './install-app.ts';

const iPhone = (browser: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${browser}`;
const method = (browser: string) => findInstallMethod(iPhone(browser), false);
const SAFARI = iPhone('Version/27.1 Mobile/15E148 Safari/604.1');
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  captureInstallPrompt();
});
beforeEach(() => {
  server.use(...createGroceryMocks().handlers);
});
afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'standalone');
  localStorage.clear();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

async function openLists(userAgent: string, language = 'fr-FR') {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
  await renderGroceriesAt('/');
  // The drawer hides the page from assistive technologies.
  await screen.findByRole('heading', { level: 1, name: fr.lists.title, hidden: true });
}
const drawer = () => screen.queryByRole('dialog', { name: fr.install.title });

/** What Chromium does when the application can be installed. */
function offerPrompt(outcome: 'accepted' | 'dismissed') {
  const prompt = vi.fn(async () => ({ outcome }));
  act(() => {
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
  });
  return prompt;
}

describe('InstallDrawer', () => {
  it('explains how to install from Safari, naming buttons as the phone does', async () => {
    await openLists(SAFARI, 'en-US');

    const steps = within(await screen.findByRole('dialog', { name: fr.install.title }))
      .getAllByRole('listitem')
      .map((step) => step.textContent);
    expect(steps).toEqual([
      expect.stringContaining('dans la barre d’adresse.'),
      expect.stringContaining('« Share »'),
      expect.stringContaining('« More… »'),
      expect.stringContaining('« Add to Home Screen »'),
      expect.stringContaining('« Add »'),
    ]);
  });

  it('waits for two weeks once put off', async () => {
    await openLists(SAFARI);

    await userEvent.click(await screen.findByRole('button', { name: fr.install.later }));

    await vi.waitFor(() => {
      expect(drawer()).not.toBeInTheDocument();
    });
    const day = 24 * 60 * 60 * 1000;
    expect(canOfferInstall(Date.now() + 13 * day)).toBe(false);
    expect(canOfferInstall(Date.now() + 15 * day)).toBe(true);
  });

  it('is never shown again to those who have the application', async () => {
    await openLists(SAFARI);

    await userEvent.click(await screen.findByRole('button', { name: fr.install.alreadyInstalled }));

    expect(canOfferInstall(Number.MAX_SAFE_INTEGER)).toBe(false);
  });

  it('is not shown in the installed application, nor on computers', async () => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
    await openLists(SAFARI);
    expect(drawer()).not.toBeInTheDocument();

    expect(findInstallMethod('Mozilla/5.0 (Macintosh) Version/27.0 Safari/605.1.15', true)).toBe(
      undefined,
    );
  });

  it('opens the dialog of Android browsers, once they offer it', async () => {
    await openLists(ANDROID_CHROME);
    expect(drawer()).not.toBeInTheDocument();

    const prompt = offerPrompt('accepted');
    await userEvent.click(await screen.findByRole('button', { name: fr.install.install }));

    expect(prompt).toHaveBeenCalledOnce();
    await vi.waitFor(() => {
      expect(drawer()).not.toBeInTheDocument();
    });
    expect(canOfferInstall(Number.MAX_SAFE_INTEGER)).toBe(false);
  });

  it('finds the steps of each browser', () => {
    expect(method('Version/26.2 Mobile/15E148 Safari/604.1')).toBe('safari-more-menu');
    expect(method('Version/18.5 Mobile/15E148 Safari/604.1')).toBe('safari-toolbar');
    expect(method('CriOS/143.0.0.0 Mobile/15E148 Safari/604.1')).toBe('chrome-ios');
    expect(method('FxiOS/146.0 Mobile/15E148 Safari/604.1')).toBeUndefined();
    expect(method('Mobile/15E148 Instagram 400.0')).toBeUndefined();
    expect(
      findInstallMethod('Mozilla/5.0 (Android 16; Mobile; rv:146.0) Firefox/146.0', false),
    ).toBe('firefox-android');
  });
});
