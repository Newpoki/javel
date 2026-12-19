import { Button } from '@javel/shared-ui/components/button';
import {
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { cn } from '@javel/shared-utils';
import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { Sheet } from './sheet.tsx';

export type OptionsMenuProps = {
  label: string;
  /** Told to screen readers. */
  description: string;
  editLabel: string;
  onEdit: () => void;
  deleteLabel: string;
  onDelete: () => void;
  className?: string | undefined;
};

/** Button opening the options of a house or of a room: change or delete it. */
export function OptionsMenu({
  label,
  description,
  editLabel,
  onEdit,
  deleteLabel,
  onDelete,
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
        <div className="flex flex-col p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <Button
            variant="ghost"
            size="lg"
            className="w-full justify-start"
            onClick={choose(onEdit)}
          >
            <PencilIcon aria-hidden />
            {editLabel}
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
            onClick={choose(onDelete)}
          >
            <Trash2Icon aria-hidden />
            {deleteLabel}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
