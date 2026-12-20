import type { TransactionKind } from '@javel/accountant-utils';
import { cn } from '@javel/shared-utils';
import { TrendingDownIcon, TrendingUpIcon } from 'lucide-react';

/** Whether money comes in or goes out, as a round icon; decorative, next to a text. */
export function TransactionIcon({
  kind,
  className,
}: {
  kind: TransactionKind;
  className?: string;
}) {
  const isIncome = kind === 'INCOME';
  const Icon = isIncome ? TrendingUpIcon : TrendingDownIcon;

  return (
    <span
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full text-pastel-foreground',
        isIncome ? 'bg-pastel-green' : 'bg-pastel-orange',
        className,
      )}
      aria-hidden
    >
      <Icon className="size-4 text-pastel-foreground!" />
    </span>
  );
}
