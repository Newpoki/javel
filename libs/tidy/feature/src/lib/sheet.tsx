import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { FITTED_DRAWER_CLASS } from '@javel/shared-ui/lib/tall-drawer';
import type { ComponentProps, ReactNode } from 'react';

export type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Mounted only while open, so that every opening starts anew. */
  children: ReactNode;
};

/** A drawer (a dialog on wide screens) as high as its content, up to most of the screen. */
export function Sheet({ open, onOpenChange, children }: SheetProps) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        showCloseButton={false}
        drawerClassName={FITTED_DRAWER_CLASS}
        dialogClassName="flex max-h-[85dvh] flex-col gap-0 overflow-hidden p-0"
      >
        {children}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export type SheetFormProps = Omit<ComponentProps<'form'>, 'title' | 'onSubmit' | 'action'> & {
  title: string;
  /** Told to screen readers. */
  description: string;
  /** Button at the top right. */
  headerAction?: ReactNode;
  /** Buttons always in view below the fields, at the right. */
  footer?: ReactNode;
  onSubmit: () => void;
};

/** The form filling a {@link Sheet}: its fields scroll between its title and its buttons. */
export function SheetForm({
  title,
  description,
  headerAction,
  footer,
  onSubmit,
  children,
  ...props
}: SheetFormProps) {
  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        // Forms may be opened from one another: portals still pass events up.
        event.stopPropagation();
        onSubmit();
      }}
      {...props}
    >
      <div className="flex min-h-13 items-center justify-between gap-2 py-2 pr-2 pl-4">
        <ResponsiveDialogHeader className="min-w-0 p-0 text-left!">
          <ResponsiveDialogTitle className="break-words">{title}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="sr-only">
            {description}
          </ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        {headerAction}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-4">
        {children}
      </div>
      {footer !== undefined && (
        <div className="flex justify-end px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] standalone:pb-[max(1.75rem,env(safe-area-inset-bottom))]">
          {footer}
        </div>
      )}
    </form>
  );
}
