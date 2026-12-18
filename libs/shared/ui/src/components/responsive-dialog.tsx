import { cn } from 'cn';
import {
  createContext,
  useContext,
  type AnimationEvent,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';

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
   * Closes the drawer on Escape or a tap outside (the default). Without, only the content's
   * own actions close it, and dragging it down. A dialog always closes both ways.
   */
  dismissibleDrawer?: boolean;
  /**
   * Element to focus once open: at once in a dialog, once a drawer has slid in. Focusing a
   * field while the drawer still moves opens the phone's keyboard over it.
   */
  initialFocus?: RefObject<HTMLElement | null>;
};

export function ResponsiveDialogContent({
  className,
  drawerClassName,
  dialogClassName,
  showCloseButton = true,
  dismissibleDrawer = true,
  initialFocus,
  ...props
}: ResponsiveDialogContentProps) {
  const keepOpen = dismissibleDrawer
    ? {}
    : {
        onEscapeKeyDown: (event: KeyboardEvent) => {
          event.preventDefault();
        },
        onPointerDownOutside: (event: Event) => {
          event.preventDefault();
        },
      };

  const dialogFocus =
    initialFocus === undefined
      ? {}
      : {
          onOpenAutoFocus: (event: Event) => {
            event.preventDefault();
            initialFocus.current?.focus();
          },
        };
  const drawerFocus =
    initialFocus === undefined
      ? {}
      : {
          // The drawer slides in with a CSS animation; closing runs another one.
          onAnimationEnd: (event: AnimationEvent<HTMLDivElement>) => {
            if (
              event.target === event.currentTarget &&
              event.currentTarget.dataset['state'] === 'open'
            ) {
              initialFocus.current?.focus();
            }
          },
        };

  return useContext(IsDesktop) ? (
    <DialogContent
      showCloseButton={showCloseButton}
      className={cn(className, dialogClassName)}
      {...dialogFocus}
      {...props}
    />
  ) : (
    <DrawerContent
      className={cn(className, drawerClassName)}
      {...keepOpen}
      {...drawerFocus}
      {...props}
    />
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
