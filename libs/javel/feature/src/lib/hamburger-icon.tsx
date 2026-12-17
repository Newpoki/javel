import { cn } from '@javel/shared-utils';

const BAR = 'absolute left-0 h-0.5 w-4 rounded-full bg-foreground transition-all duration-100';

/** Two bars that turn into a cross when the menu is open. */
export function HamburgerIcon({ open }: { open: boolean }) {
  return (
    <span aria-hidden className="relative block size-4">
      <span className={cn(BAR, open ? 'top-[0.4rem] rotate-45' : 'top-1')} />
      <span className={cn(BAR, open ? 'top-[0.4rem] -rotate-45' : 'top-2.5')} />
    </span>
  );
}
