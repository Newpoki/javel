import { Button } from '@javel/shared-ui/components/button';
import {
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { cn } from '@javel/shared-utils';
import { EllipsisVerticalIcon, PencilIcon, Trash2Icon, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { Sheet } from './sheet.tsx';

type MenuOption = { label: string; onSelect: () => void };

export type OptionsMenuProps = {
  label: string;
  /** Told to screen readers. */
  description: string;
  /** Changes it; not offered to guests. */
  edit?: MenuOption | undefined;
  /** Deletes or leaves it, at the bottom. */
  remove: MenuOption & { icon?: LucideIcon };
  /** Shown between the options. */
  children?: ReactNode;
  className?: string | undefined;
};

/** Button opening the options of a house or of a room: change it, delete it or leave it. */
export function OptionsMenu({
  label,
  description,
  edit,
  remove: { icon: RemoveIcon = Trash2Icon, ...remove },
  children,
  className,
}: OptionsMenuProps) {
  const [open, setOpen] = useState(false);

  /** Closes the menu, then opens the chosen option. */
  const choose = (option: () => void) => () => {
    setOpen(false);
    option();
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon-lg"
        className={cn('-mr-2 shrink-0', className)}
        aria-label={label}
        onClick={() => {
          setOpen(true);
        }}
      >
        <EllipsisVerticalIcon aria-hidden />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <ResponsiveDialogHeader className="sr-only">
          <ResponsiveDialogTitle>{label}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{description}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {edit !== undefined && (
            <Button
              variant="ghost"
              size="lg"
              className="w-full justify-start"
              onClick={choose(edit.onSelect)}
            >
              <PencilIcon aria-hidden />
              {edit.label}
            </Button>
          )}
          {children}
          <Button
            variant="ghost"
            size="lg"
            className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
            onClick={choose(remove.onSelect)}
          >
            <RemoveIcon aria-hidden />
            {remove.label}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
