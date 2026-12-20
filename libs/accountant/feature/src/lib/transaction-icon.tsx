import type { TransactionKind } from '@javel/accountant-utils';
import { cn } from '@javel/shared-utils';
import { ArrowRightLeftIcon, TrendingDownIcon, TrendingUpIcon } from 'lucide-react';

const LOOKS = {
  INCOME: { Icon: TrendingUpIcon, className: 'bg-pastel-green' },
  EXPENSE: { Icon: TrendingDownIcon, className: 'bg-pastel-orange' },
  TRANSFER: { Icon: ArrowRightLeftIcon, className: 'bg-pastel-blue' },
} as const;

/** Whether money comes in, goes out or moves between accounts; decorative, next to a text. */
export function TransactionIcon({
  kind,
  className,
}: {
  kind: TransactionKind | 'TRANSFER';
  className?: string;
}) {
  const { Icon, className: color } = LOOKS[kind];

  return (
    <span
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-full text-pastel-foreground',
        color,
        className,
      )}
      aria-hidden
    >
      <Icon className="size-4 text-pastel-foreground!" />
    </span>
  );
}
