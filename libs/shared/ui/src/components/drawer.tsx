import { cn } from 'cn';
import * as React from 'react';
import { Drawer as DrawerPrimitive } from 'vaul';

/**
 * The drawer itself. It keeps clear of a phone's keyboard on its own (see {@link DrawerHandle}):
 * that of vaul froze its height and let Safari move the page under it.
 */
function Drawer({
  repositionInputs = false,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  return <DrawerPrimitive.Root data-slot="drawer" repositionInputs={repositionInputs} {...props} />;
}

function DrawerTrigger({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Trigger>) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

function DrawerPortal({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Portal>) {
  return <DrawerPrimitive.Portal data-slot="drawer-portal" {...props} />;
}

function DrawerClose({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Close>) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      data-slot="drawer-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-black/10 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
        className,
      )}
      {...props}
    />
  );
}

/** What opens the keyboard of a phone when focused. */
const TYPED_IN = [
  'input:not([readonly], [type=radio], [type=checkbox], [type=range], [type=file], [type=button], [type=submit])',
  'textarea:not([readonly])',
  '[contenteditable]:not([contenteditable=false])',
].join(', ');

/**
 * The bar at the top of a drawer. It also keeps the drawer above a phone's keyboard, in what is
 * left of the screen: it tells the drawer how far up the keyboard comes (`--keyboard-inset`) and
 * how high the part of the page still in view is (`--visible-height`).
 *
 * Safari may still tell the height that the keyboard left once it is closed, even to a drawer opened
 * later: without a field being typed in, there is no keyboard to keep clear of.
 */
function DrawerHandle() {
  const handle = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    // Missing from some browsers, as from jsdom, though not from the DOM types.
    const viewport = (window.visualViewport as VisualViewport | null | undefined) ?? null;
    const drawer = handle.current?.parentElement ?? null;
    if (viewport === null || drawer === null) {
      return undefined;
    }
    const fit = () => {
      if (document.activeElement?.matches(TYPED_IN) !== true) {
        drawer.style.removeProperty('--keyboard-inset');
        drawer.style.removeProperty('--visible-height');
        return;
      }
      // Safari may also scroll the page up to the focused field: the view starts lower.
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      drawer.style.setProperty('--keyboard-inset', `${inset}px`);
      drawer.style.setProperty('--visible-height', `${viewport.height}px`);
    };
    // Between two fields, nothing has the focus for a moment: wait for the next one to have it.
    let frame = 0;
    const fitSoon = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    document.addEventListener('focusin', fitSoon);
    document.addEventListener('focusout', fitSoon);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('focusin', fitSoon);
      document.removeEventListener('focusout', fitSoon);
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }, []);

  return (
    <div
      ref={handle}
      className="mx-auto mt-4 hidden h-1 w-[100px] shrink-0 rounded-full bg-muted group-data-[vaul-drawer-direction=bottom]/drawer-content:block"
    />
  );
}

/**
 * The panel of a drawer. In an installed application, where no browser bar is below it, one
 * from the bottom keeps its content further from the edge and rounded corners of the phone.
 */
function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPortal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.Content
        data-slot="drawer-content"
        className={cn(
          'group/drawer-content fixed z-50 flex h-auto flex-col bg-popover text-sm text-popover-foreground data-[vaul-drawer-direction=bottom]:inset-x-0 data-[vaul-drawer-direction=bottom]:bottom-[var(--keyboard-inset,0px)] data-[vaul-drawer-direction=bottom]:mt-24 data-[vaul-drawer-direction=bottom]:max-h-[80vh] standalone:data-[vaul-drawer-direction=bottom]:pb-3 data-[vaul-drawer-direction=bottom]:rounded-t-xl data-[vaul-drawer-direction=bottom]:border-t data-[vaul-drawer-direction=left]:inset-y-0 data-[vaul-drawer-direction=left]:left-0 data-[vaul-drawer-direction=left]:w-3/4 data-[vaul-drawer-direction=left]:rounded-r-xl data-[vaul-drawer-direction=left]:border-r data-[vaul-drawer-direction=right]:inset-y-0 data-[vaul-drawer-direction=right]:right-0 data-[vaul-drawer-direction=right]:w-3/4 data-[vaul-drawer-direction=right]:rounded-l-xl data-[vaul-drawer-direction=right]:border-l data-[vaul-drawer-direction=top]:inset-x-0 data-[vaul-drawer-direction=top]:top-0 data-[vaul-drawer-direction=top]:mb-24 data-[vaul-drawer-direction=top]:max-h-[80vh] data-[vaul-drawer-direction=top]:rounded-b-xl data-[vaul-drawer-direction=top]:border-b data-[vaul-drawer-direction=left]:sm:max-w-sm data-[vaul-drawer-direction=right]:sm:max-w-sm',
          className,
        )}
        {...props}
      >
        <DrawerHandle />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

function DrawerHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        'flex flex-col gap-0.5 p-4 group-data-[vaul-drawer-direction=bottom]/drawer-content:text-center group-data-[vaul-drawer-direction=top]/drawer-content:text-center md:gap-0.5 md:text-left',
        className,
      )}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn('mt-auto flex flex-col gap-2 p-4', className)}
      {...props}
    />
  );
}

function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn('text-base font-medium text-foreground', className)}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
