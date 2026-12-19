import { cn } from 'cn';
import type * as React from 'react';

import { Button } from './button.tsx';

/**
 * Main action of a page, floating 16px from the bottom and from the right of
 * the screen (more where the device's safe area requires it). In an installed
 * application, no browser bar keeps it off the rounded corners of the phone:
 * it floats 28px from them. Give an icon-only button an `aria-label`.
 */
export function FloatingActionButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      size="lg"
      className={cn(
        'fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 standalone:right-[max(1.75rem,env(safe-area-inset-right))] standalone:bottom-[max(1.75rem,env(safe-area-inset-bottom))] h-12 min-w-12 rounded-full px-3 text-base shadow-lg [&_svg:not([class*=size-])]:size-5',
        className,
      )}
      {...props}
    />
  );
}
