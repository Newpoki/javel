import { renderWithI18n } from '@javel/shared-i18n/testing';
import { fireEvent, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import fr from '../i18n/fr.json';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from './responsive-dialog.tsx';

function renderDialog({ dismissibleDrawer = true } = {}) {
  const onOpenChange = vi.fn<(open: boolean) => void>();
  const field = createRef<HTMLInputElement>();
  renderWithI18n(
    <ResponsiveDialog open onOpenChange={onOpenChange}>
      <ResponsiveDialogContent dismissibleDrawer={dismissibleDrawer} initialFocus={field}>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Options</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>Pick one.</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <input ref={field} aria-label="Name" />
      </ResponsiveDialogContent>
    </ResponsiveDialog>,
    { resources: { common: fr } },
  );
  return { onOpenChange, dialog: screen.getByRole('dialog', { name: 'Options' }) };
}

function stubDesktop() {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ResponsiveDialog', () => {
  it('is a drawer from the bottom on phones', () => {
    const { dialog } = renderDialog();

    expect(dialog).toHaveAttribute('data-slot', 'drawer-content');
    expect(screen.queryByRole('button', { name: fr.dialog.close })).not.toBeInTheDocument();
  });

  it('is a centred dialog, with a close button, on wider screens', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { dialog, onOpenChange } = renderDialog();

    expect(dialog).toHaveAttribute('data-slot', 'dialog-content');
    await userEvent.click(screen.getByRole('button', { name: fr.dialog.close }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('focuses its initial field once the drawer has slid in, not before', () => {
    const { dialog } = renderDialog();

    expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveFocus();
    fireEvent.animationEnd(dialog);

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
  });

  it('keeps a drawer above the keyboard, in what is left of the screen', () => {
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight,
      offsetTop: 0,
    });
    vi.stubGlobal('visualViewport', viewport);
    const { dialog } = renderDialog();
    const inset = () => dialog.style.getPropertyValue('--keyboard-inset');
    expect(inset()).toBe('');
    screen.getByRole('textbox', { name: 'Name' }).focus();

    // The keyboard opens, and Safari scrolls the page up by 40 pixels.
    Object.assign(viewport, { height: window.innerHeight - 340, offsetTop: 40 });
    viewport.dispatchEvent(new Event('resize'));
    expect(inset()).toBe('300px');
    expect(dialog.style.getPropertyValue('--visible-height')).toBe(`${window.innerHeight - 340}px`);
    // vaul leaves its height alone.
    expect(dialog.style.height).toBe('');

    Object.assign(viewport, { height: window.innerHeight, offsetTop: 0 });
    viewport.dispatchEvent(new Event('resize'));
    expect(inset()).toBe('0px');
  });

  it('gives a drawer its height back when Safari still tells that of a closed keyboard', async () => {
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight - 340,
      offsetTop: 0,
    });
    vi.stubGlobal('visualViewport', viewport);
    const { dialog } = renderDialog();
    const inset = () => dialog.style.getPropertyValue('--keyboard-inset');
    const field = screen.getByRole('textbox', { name: 'Name' });
    // Opened after the keyboard closed.
    expect(inset()).toBe('');

    field.focus();
    await vi.waitFor(() => {
      expect(inset()).toBe('340px');
    });

    // The keyboard closes without another event of the viewport.
    field.blur();
    await vi.waitFor(() => {
      expect(inset()).toBe('');
    });
    expect(dialog.style.getPropertyValue('--visible-height')).toBe('');
  });

  it('focuses its initial field at once in a dialog', async () => {
    stubDesktop();
    renderDialog();

    await vi.waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    });
  });

  it('closes on Escape by default', async () => {
    const { onOpenChange } = renderDialog();

    await userEvent.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps a drawer that is not dismissible open on Escape', async () => {
    const { onOpenChange } = renderDialog({ dismissibleDrawer: false });

    await userEvent.keyboard('{Escape}');

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('closes a dialog on Escape or a click outside in any case', async () => {
    stubDesktop();
    const { onOpenChange } = renderDialog({ dismissibleDrawer: false });

    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledTimes(1);

    const overlay = document.querySelector('[data-slot="dialog-overlay"]');
    await userEvent.click(overlay ?? document.body, { pointerEventsCheck: 0 });
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});
