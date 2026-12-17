import { cn } from 'cn';
import type * as React from 'react';

import { Button } from './button.tsx';

/**
 * Main action of a page, floating at the bottom right above the content, as
 * far from the bottom as from the right (more only where the device's safe
 * area requires it). Give an icon-only button an `aria-label`.
 */
export function FloatingActionButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      size="lg"
      className={cn(
        'fixed right-[max(1.25rem,env(safe-area-inset-right))] bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 h-12 min-w-12 rounded-full px-3 text-base shadow-lg md:right-8 md:bottom-8 [&_svg:not([class*=size-])]:size-5',
        className,
      )}
      {...props}
    />
  );
}
