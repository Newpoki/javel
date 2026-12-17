import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import fr from '../i18n/fr.json';
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from './responsive-dialog.tsx';

function renderDialog({ dismissible = true } = {}) {
  const onOpenChange = vi.fn<(open: boolean) => void>();
  renderWithI18n(
    <ResponsiveDialog open onOpenChange={onOpenChange}>
      <ResponsiveDialogContent dismissible={dismissible}>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>Options</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>Pick one.</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
      </ResponsiveDialogContent>
    </ResponsiveDialog>,
    { resources: { common: fr } },
  );
  return { onOpenChange, dialog: screen.getByRole('dialog', { name: 'Options' }) };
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

  it('closes on Escape by default', async () => {
    const { onOpenChange } = renderDialog();

    await userEvent.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('stays open on Escape when it is not dismissible', async () => {
    const { onOpenChange } = renderDialog({ dismissible: false });

    await userEvent.keyboard('{Escape}');

    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
