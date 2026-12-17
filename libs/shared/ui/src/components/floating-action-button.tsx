import { cn } from 'cn';
import type * as React from 'react';

import { Button } from './button.tsx';

/**
 * Main action of a page, floating at the bottom right above the content. Give
 * an icon-only button an `aria-label`.
 */
export function FloatingActionButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      size="lg"
      className={cn(
        'fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 h-14 min-w-14 rounded-full px-4 text-base shadow-lg md:right-8 md:bottom-8 [&_svg:not([class*=size-])]:size-6',
        className,
      )}
      {...props}
    />
  );
}
