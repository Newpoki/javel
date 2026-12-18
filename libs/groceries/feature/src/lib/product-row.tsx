import { useTranslation } from '@javel/shared-i18n';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import { CircleCheckIcon, CircleIcon } from 'lucide-react';

import { TAP_VIBRATION, vibrate } from './haptics.ts';

declare module 'react' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation requires an interface.
  interface InputHTMLAttributes<T> {
    /** Makes a checkbox a native switch in Safari, the only browser knowing the attribute. */
    switch?: T extends HTMLInputElement ? '' : never;
  }
}

export type ProductRowProps = {
  label: string;
  checked: boolean;
  onToggle: () => void;
  /** Opens the product from its name; without it, the whole row checks and unchecks it. */
  onOpen?: (() => void) | undefined;
  /** Whether the product opens to be read only. */
  readOnly?: boolean;
};

/**
 * A product to check or uncheck with a tap, on its icon only when the rest of the row opens it:
 * an empty circle until it is in the cart, then a check.
 *
 * Taps give haptic feedback: through the Vibration API where it exists and, on iPhones, because
 * the icon is in the label of a native (hidden) switch. iOS only plays it when a finger really
 * taps the label, so the row must not toggle the product from a script instead.
 */
export function ProductRow({
  label,
  checked,
  onToggle,
  onOpen,
  readOnly = false,
}: ProductRowProps) {
  const { t } = useTranslation('groceries');
  const toggle = (
    <>
      <input
        type="checkbox"
        switch=""
        className="sr-only"
        aria-label={label}
        checked={checked}
        onChange={() => {
          vibrate(TAP_VIBRATION);
          onToggle();
        }}
      />
      {checked ? (
        <CircleCheckIcon className="size-5 shrink-0 text-primary" aria-hidden />
      ) : (
        <CircleIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      )}
    </>
  );
  const name = (
    <span className={cn('min-w-0 break-words', checked && 'text-muted-foreground line-through')}>
      {label}
    </span>
  );

  if (onOpen === undefined) {
    return (
      <label className="relative flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-md px-2 py-3 text-left transition-colors select-none hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        {toggle}
        {name}
      </label>
    );
  }
  return (
    <div className="flex w-full min-w-0 items-stretch rounded-md transition-colors hover:bg-muted/50">
      {/* Larger than the icon, for fingers; the name starts where it does in other rows. */}
      <label className="relative flex shrink-0 cursor-pointer items-center rounded-md py-3 pr-3 pl-2 select-none has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        {toggle}
      </label>
      <button
        type="button"
        aria-label={readOnly ? t('product.view', { label }) : t('product.edit', { label })}
        className="flex min-w-0 flex-1 items-center rounded-md py-3 pr-2 text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        onClick={onOpen}
      >
        {name}
      </button>
    </div>
  );
}

/** Placeholder of {@link ProductRow}; `width` mimics labels of various lengths. */
export function ProductRowSkeleton({ width }: { width: string }) {
  return (
    <div className="flex items-center gap-3 px-2 py-3">
      <Skeleton className="size-5 shrink-0 rounded-full" />
      <Skeleton className={cn('h-4', width)} />
    </div>
  );
}
