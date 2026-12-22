import { formatCents } from '@javel/accountant-utils';
import { useLocale } from '@javel/shared-i18n';
import { RollingNumber } from '@javel/shared-ui/components/rolling-number';
import { cn } from '@javel/shared-utils';

export type BalanceAmountProps = {
  cents: number;
  /** Rolls the digits as the amount appears. */
  rolling?: boolean;
  className?: string;
};

/** What an account holds; overdrawn, its minus sign comes with a colour. */
export function BalanceAmount({ cents, rolling = false, className }: BalanceAmountProps) {
  const { locale } = useLocale();
  const amount = formatCents(cents, locale);

  return (
    <span className={cn('tabular-nums', cents < 0 && 'text-destructive', className)}>
      {rolling ? <RollingNumber value={amount} /> : amount}
    </span>
  );
}
