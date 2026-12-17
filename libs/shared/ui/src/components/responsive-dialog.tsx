import { cn } from 'cn';
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react';

import { useMediaQuery } from '../hooks/use-media-query.ts';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog.tsx';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from './drawer.tsx';

/** From this width on (Tailwind's `md`), a responsive dialog is a centred dialog. */
const DESKTOP_QUERY = '(min-width: 768px)';

const IsDesktop = createContext(false);

export type ResponsiveDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** On phones, focuses the first field on opening (dialogs always do). */
  autoFocus?: boolean;
  children: ReactNode;
};

/**
 * A drawer from the bottom of the screen on phones, a centred dialog on wider
 * screens. Build it from the `ResponsiveDialog*` parts below.
 */
export function ResponsiveDialog({
  open,
  onOpenChange,
  autoFocus = false,
  children,
}: ResponsiveDialogProps) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  return (
    <IsDesktop.Provider value={isDesktop}>
      {isDesktop ? (
        <Dialog open={open} onOpenChange={onOpenChange}>
          {children}
        </Dialog>
      ) : (
        <Drawer open={open} onOpenChange={onOpenChange} autoFocus={autoFocus}>
          {children}
        </Drawer>
      )}
    </IsDesktop.Provider>
  );
}

export type ResponsiveDialogContentProps = ComponentProps<'div'> & {
  /** Classes for the drawer only, e.g. its height. */
  drawerClassName?: string;
  /** Classes for the dialog only, e.g. its width. */
  dialogClassName?: string;
  /** Shows the dialog's close button; drawers close by dragging or tapping outside. */
  showCloseButton?: boolean;
  /**
   * Closes on Escape or a click outside (the default). Without, only the content's own
   * actions close it, and dragging a drawer down.
   */
  dismissible?: boolean;
};

export function ResponsiveDialogContent({
  className,
  drawerClassName,
  dialogClassName,
  showCloseButton = true,
  dismissible = true,
  ...props
}: ResponsiveDialogContentProps) {
  const keepOpen = dismissible
    ? {}
    : {
        onEscapeKeyDown: (event: KeyboardEvent) => {
          event.preventDefault();
        },
        onPointerDownOutside: (event: Event) => {
          event.preventDefault();
        },
      };

  return useContext(IsDesktop) ? (
    <DialogContent
      showCloseButton={showCloseButton}
      className={cn(className, dialogClassName)}
      {...keepOpen}
      {...props}
    />
  ) : (
    <DrawerContent className={cn(className, drawerClassName)} {...keepOpen} {...props} />
  );
}

export function ResponsiveDialogHeader(props: ComponentProps<'div'>) {
  return useContext(IsDesktop) ? <DialogHeader {...props} /> : <DrawerHeader {...props} />;
}

export function ResponsiveDialogFooter(props: ComponentProps<'div'>) {
  return useContext(IsDesktop) ? <DialogFooter {...props} /> : <DrawerFooter {...props} />;
}

export function ResponsiveDialogTitle(props: ComponentProps<typeof DialogTitle>) {
  return useContext(IsDesktop) ? <DialogTitle {...props} /> : <DrawerTitle {...props} />;
}

export function ResponsiveDialogDescription(props: ComponentProps<typeof DialogDescription>) {
  return useContext(IsDesktop) ? (
    <DialogDescription {...props} />
  ) : (
    <DrawerDescription {...props} />
  );
}

export function ResponsiveDialogClose(props: ComponentProps<typeof DialogClose>) {
  return useContext(IsDesktop) ? <DialogClose {...props} /> : <DrawerClose {...props} />;
}
